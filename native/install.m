#import <AppKit/AppKit.h>
#import <Security/Security.h>
#include <stdio.h>
#include <sys/stat.h>
#include <unistd.h>

// This tool runs as the logged-in user. Only accept the product's signed
// Developer ID bundles, even if a different app has the same display name.
static NSString *const identifier = @"io.github.bhowerton.deskcritters";
static NSString *version(NSURL *url) {
  // Cocoa and realpath disagree about /private/var in translocated URLs.
  // Reject a symlink in the app slot without comparing those path strings.
  struct stat infoStat;
  if (!url || lstat(url.fileSystemRepresentation, &infoStat) || !S_ISDIR(infoStat.st_mode)) return nil;
  SecStaticCodeRef code = NULL;
  SecRequirementRef requirement = NULL;
  NSString *rule = [NSString stringWithFormat:
    @"anchor apple generic and identifier \"%@\" and certificate leaf[subject.OU] = N8K6XZ6YR2 "
     "and certificate leaf[field.1.2.840.113635.100.6.1.13] exists", identifier];
  BOOL valid = SecRequirementCreateWithString((__bridge CFStringRef)rule, 0, &requirement) == errSecSuccess &&
    SecStaticCodeCreateWithPath((__bridge CFURLRef)url, 0, &code) == errSecSuccess &&
    SecStaticCodeCheckValidity(code, kSecCSStrictValidate | kSecCSCheckAllArchitectures, requirement) == errSecSuccess;
  if (requirement) CFRelease(requirement);
  if (code) CFRelease(code);
  if (!valid) return nil;
  NSDictionary *info = [NSDictionary dictionaryWithContentsOfURL:[url URLByAppendingPathComponent:@"Contents/Info.plist"]];
  return [info[@"CFBundleIdentifier"] isEqual:identifier] ? info[@"CFBundleShortVersionString"] : nil;
}

static NSArray *others(void) {
  return [NSRunningApplication runningApplicationsWithBundleIdentifier:identifier];
}

static int quitCopy(pid_t pid, NSString *path) {
  for (NSRunningApplication *other in others()) {
    if (other.processIdentifier != pid) continue;
    if (pid == getppid() || ![other.bundleURL.path isEqual:path] || !version(other.bundleURL)) return 1;
    if (![other terminate]) return 1;
    // No forced quit. The old app may be waiting for the user's decision.
    for (int i = 0; i < 120 && !other.terminated; i++)
      [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.1]];
    return other.terminated ? 0 : 1;
  }
  return kill(pid, 0) == -1 && errno == ESRCH ? 0 : 1;
}

// Install a validated copy on the same filesystem. Never remove a destination
// first. On replacement, the previous bundle ends up in the staging directory.
static int commit(NSURL *copy, NSURL *target, NSString *expected, NSString *previous) {
  if (![version(copy) isEqual:expected]) return 1;
  for (NSRunningApplication *other in others())
    if ([other.bundleURL.path isEqual:target.path]) return 1;
  if (previous.length && (![version(target) isEqual:previous] ||
      [previous compare:expected options:NSNumericSearch] != NSOrderedAscending)) return 1;
  return renamex_np(copy.fileSystemRepresentation, target.fileSystemRepresentation,
                    previous.length ? RENAME_SWAP : RENAME_EXCL);
}

// Only eject a read-only disk image containing our two installer items.
// Never eject a physical volume, a translocation mount or a busy device.
static void ejectInstaller(NSURL *source) {
  NSURL *volume = source.URLByDeletingLastPathComponent;
  if (![volume.URLByDeletingLastPathComponent.path isEqual:@"/Volumes"] ||
      ![volume.lastPathComponent hasPrefix:@"Desk Critters"] ||
      ![source.lastPathComponent isEqual:@"Desk Critters.app"] || !version(source)) return;
  NSFileManager *fm = NSFileManager.defaultManager;
  NSString *link = [volume.path stringByAppendingPathComponent:@"Applications"];
  NSNumber *readOnly;
  if (![[fm destinationOfSymbolicLinkAtPath:link error:NULL] isEqual:@"/Applications"] ||
      ![volume getResourceValue:&readOnly forKey:NSURLVolumeIsReadOnlyKey error:NULL] || !readOnly.boolValue) return;
  NSTask *task = [NSTask new];
  task.executableURL = [NSURL fileURLWithPath:@"/usr/bin/hdiutil"];
  task.arguments = @[@"info", @"-plist"];
  NSPipe *pipe = [NSPipe pipe];
  task.standardOutput = pipe;
  if (![task launchAndReturnError:NULL]) return;
  NSData *data = [pipe.fileHandleForReading readDataToEndOfFile];
  NSDictionary *plist = [NSPropertyListSerialization propertyListWithData:data options:0 format:NULL error:NULL];
  for (NSDictionary *image in plist[@"images"])
    for (NSDictionary *device in image[@"system-entities"])
      if ([device[@"mount-point"] isEqual:volume.path]) {
        [NSWorkspace.sharedWorkspace unmountAndEjectDeviceAtURL:volume error:NULL];
        return;
      }
}

// Run from the destination, so the original disk image is free to eject.
static int reopen(pid_t parent, NSURL *app, NSURL *source, BOOL move) {
  NSString *installed = version(app);
  if (!installed) return 1;
  for (int i = 0; i < 200 && kill(parent, 0) == 0; i++) usleep(100000);
  if (kill(parent, 0) == 0) return 1;
  NSWorkspaceOpenConfiguration *config = NSWorkspaceOpenConfiguration.configuration;
  config.arguments = @[@"--after-install"];
  config.createsNewApplicationInstance = YES;
  [NSWorkspace.sharedWorkspace openApplicationAtURL:app configuration:config
    completionHandler:^(NSRunningApplication *opened, NSError *error) {
      if (error || ![opened.bundleURL.path isEqual:app.path]) {
        [NSWorkspace.sharedWorkspace activateFileViewerSelectingURLs:@[app]];
        exit(1);
      }
      if (move && ![source.path isEqual:app.path] && [installed isEqual:version(source)]) {
        NSString *folder = source.URLByDeletingLastPathComponent.path;
        if ([folder isEqual:[NSHomeDirectory() stringByAppendingPathComponent:@"Downloads"]] ||
            [folder isEqual:[NSHomeDirectory() stringByAppendingPathComponent:@"Desktop"]])
          [NSFileManager.defaultManager trashItemAtURL:source resultingItemURL:NULL error:NULL];
      }
      ejectInstaller(source);
      exit(0);
    }];
  [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:45]];
  return 1;
}

int main(int argc, const char *argv[]) {
  @autoreleasepool {
    NSArray<NSString *> *a = NSProcessInfo.processInfo.arguments;
    if (argc == 3 && [a[1] isEqual:@"version"]) {
      NSString *value = version([NSURL fileURLWithPath:a[2]]);
      if (!value) return 1;
      puts(value.UTF8String);
      return 0;
    }
    if (argc == 2 && [a[1] isEqual:@"running"]) {
      NSMutableArray *list = [NSMutableArray array];
      for (NSRunningApplication *other in others())
        if (other.processIdentifier != getppid() && other.bundleURL.path)
          [list addObject:@{@"pid":@(other.processIdentifier), @"path":other.bundleURL.path}];
      NSData *data = [NSJSONSerialization dataWithJSONObject:list options:0 error:NULL];
      fwrite(data.bytes, 1, data.length, stdout);
      return 0;
    }
    if (argc == 4 && [a[1] isEqual:@"quit"]) return quitCopy(a[2].intValue, a[3]);
    if (argc == 6 && [a[1] isEqual:@"commit"])
      return commit([NSURL fileURLWithPath:a[2]], [NSURL fileURLWithPath:a[3]], a[4], a[5]);
    if (argc == 6 && [a[1] isEqual:@"reopen"] && a[2].intValue > 1)
      return reopen(a[2].intValue, [NSURL fileURLWithPath:a[3]], [NSURL fileURLWithPath:a[4]], a[5].boolValue);
    return 1;
  }
}
