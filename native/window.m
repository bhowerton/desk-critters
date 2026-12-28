#import <Foundation/Foundation.h>
#import <CoreGraphics/CoreGraphics.h>
#include <string.h>
#include <unistd.h>

// The front normal window's rectangle in screen points, or an empty one.
// No screen pixels or titles are requested.
static CGRect frontWindow(pid_t parent) {
  CGWindowListOption flags = kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements;
  NSArray *windows = CFBridgingRelease(CGWindowListCopyWindowInfo(flags, kCGNullWindowID));
  for (NSDictionary *info in windows) {
    if ([info[(__bridge NSString *)kCGWindowOwnerPID] intValue] == parent ||
        [info[(__bridge NSString *)kCGWindowLayer] integerValue] != 0 ||
        [info[(__bridge NSString *)kCGWindowAlpha] doubleValue] < 0.1) continue;
    CGRect candidate;
    CFDictionaryRef bounds = (__bridge CFDictionaryRef)info[(__bridge NSString *)kCGWindowBounds];
    if (bounds && CGRectMakeWithDictionaryRepresentation(bounds, &candidate) &&
        candidate.size.width >= 180 && candidate.size.height >= 140) return candidate;
  }
  return CGRectZero;
}

// While "Make room while I type" is on, report how many keys went down since
// the last look, followed by the front window. macOS supplies a running count
// without saying which keys, so this needs no permission. Say nothing
// between keystrokes.
static int watchTyping(pid_t parent) {
  const CGEventSourceStateID session = kCGEventSourceStateCombinedSessionState;
  uint32_t last = CGEventSourceCounterForEventType(session, kCGEventKeyDown);
  while (getppid() == parent) {
    usleep(200000);
    const uint32_t count = CGEventSourceCounterForEventType(session, kCGEventKeyDown);
    const uint32_t pressed = count - last;
    last = count;
    if (!pressed) continue;
    @autoreleasepool {
      const CGRect rect = frontWindow(parent);
      printf("%u %.0f %.0f %.0f %.0f\n", pressed, rect.origin.x, rect.origin.y, rect.size.width, rect.size.height);
      if (fflush(stdout)) return 0;
    }
  }
  return 0;
}

// Without an argument the helper is started for a single edge interaction.
// Either way it exits on its own if its parent disappears.
int main(int argc, char **argv) {
  const pid_t parent = getppid();
  if (argc > 1 && !strcmp(argv[1], "typing")) return watchTyping(parent);
  for (int n = 0; n < 120 && getppid() == parent; ++n) {
    @autoreleasepool {
      const CGRect rect = frontWindow(parent);
      printf("%.0f %.0f %.0f %.0f\n", rect.origin.x, rect.origin.y, rect.size.width, rect.size.height);
      fflush(stdout);
    }
    usleep(100000);
  }
  return 0;
}
