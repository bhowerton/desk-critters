//go:build windows

// Report the foreground window rectangle in physical pixels. Electron
// converts it to display-independent points for the overlay.
package main

import (
	"fmt"
	"os"
	"syscall"
	"time"
	"unsafe"
)

type rect struct {
	left, top, right, bottom int32
}

func main() {
	user := syscall.NewLazyDLL("user32.dll")
	foreground := user.NewProc("GetForegroundWindow")
	owner := user.NewProc("GetWindowThreadProcessId")
	bounds := user.NewProc("GetWindowRect")
	dwmBounds := syscall.NewLazyDLL("dwmapi.dll").NewProc("DwmGetWindowAttribute")
	dpi := user.NewProc("SetProcessDpiAwarenessContext")
	if dpi.Find() == nil {
		dpi.Call(^uintptr(3)) // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2
	}
	parent := uint32(os.Getppid())
	for n := 0; n < 120; n++ {
		hwnd, _, _ := foreground.Call()
		var id uint32
		var r rect
		owner.Call(hwnd, uintptr(unsafe.Pointer(&id)))
		if hwnd != 0 && id != parent {
			const extendedFrameBounds = 9
			ok, _, _ := dwmBounds.Call(hwnd, extendedFrameBounds, uintptr(unsafe.Pointer(&r)), unsafe.Sizeof(r))
			if ok != 0 {
				bounds.Call(hwnd, uintptr(unsafe.Pointer(&r)))
			}
		}
		fmt.Println(r.left, r.top, r.right-r.left, r.bottom-r.top)
		time.Sleep(100 * time.Millisecond)
	}
}
