#import <Foundation/Foundation.h>
#import <CoreGraphics/CoreGraphics.h>
#include <unistd.h>

// Emit only the front normal window's rectangle (in screen points).
// The helper is started for a single edge interaction and exits on its
// own if its parent disappears. No screen pixels or titles are requested.
int main(void) {
  const pid_t parent = getppid();
  for (int n = 0; n < 120 && getppid() == parent; ++n) {
    @autoreleasepool {
      CGRect rect = CGRectZero;
      CGWindowListOption flags = kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements;
      NSArray *windows = CFBridgingRelease(CGWindowListCopyWindowInfo(flags, kCGNullWindowID));
      for (NSDictionary *info in windows) {
        if ([info[(__bridge NSString *)kCGWindowOwnerPID] intValue] == parent ||
            [info[(__bridge NSString *)kCGWindowLayer] integerValue] != 0 ||
            [info[(__bridge NSString *)kCGWindowAlpha] doubleValue] < 0.1) continue;
        CGRect candidate;
        CFDictionaryRef bounds = (__bridge CFDictionaryRef)info[(__bridge NSString *)kCGWindowBounds];
        if (bounds && CGRectMakeWithDictionaryRepresentation(bounds, &candidate) &&
            candidate.size.width >= 180 && candidate.size.height >= 140) {
          rect = candidate;
          break;
        }
      }
      printf("%.0f %.0f %.0f %.0f\n", rect.origin.x, rect.origin.y, rect.size.width, rect.size.height);
      fflush(stdout);
    }
    usleep(100000);
  }
  return 0;
}
