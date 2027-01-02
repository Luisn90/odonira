package main

import (
	"golang.org/x/sys/windows"
	"net/http"
	"runtime"
	"time"
	"unsafe"
)

// WinMM supports the default Windows input without a Web Audio context.
// Pin all buffers until waveInReset and waveInUnprepareHeader have returned.
type waveFormat struct {
	tag, channels      uint16
	hz, rate           uint32
	align, bits, extra uint16
}
type waveHeader struct {
	data           *byte
	size, recorded uint32
	user           uintptr
	flags, loops   uint32
	next, reserved uintptr
}

func init() { capture = windowsInput }
func windowsInput(w http.ResponseWriter, r *http.Request) {
	mm := windows.NewLazySystemDLL("winmm.dll")
	var handle uintptr
	fmt := waveFormat{1, 1, 16000, 32000, 2, 16, 0}
	rc, _, _ := mm.NewProc("waveInOpen").Call(uintptr(unsafe.Pointer(&handle)), 0xffffffff, uintptr(unsafe.Pointer(&fmt)), 0, 0, 0)
	if rc != 0 {
		http.Error(w, "No se pudo abrir la entrada predeterminada de Windows.", 503)
		return
	}
	var pins runtime.Pinner
	defer pins.Unpin()
	defer mm.NewProc("waveInClose").Call(handle)
	const n = 8
	headers := new([n]waveHeader)
	frames := new([n][2048]byte)
	pins.Pin(headers)
	pins.Pin(frames)
	sz := unsafe.Sizeof(headers[0])
	prepared := 0
	defer func() {
		mm.NewProc("waveInReset").Call(handle)
		for i := 0; i < prepared; i++ {
			mm.NewProc("waveInUnprepareHeader").Call(handle, uintptr(unsafe.Pointer(&headers[i])), sz)
		}
	}()
	add := mm.NewProc("waveInAddBuffer")
	for i := range headers {
		h := &headers[i]
		h.data = &frames[i][0]
		h.size = 2048
		if e, _, _ := mm.NewProc("waveInPrepareHeader").Call(handle, uintptr(unsafe.Pointer(h)), sz); e != 0 {
			http.Error(w, "Audio", 503)
			return
		}
		prepared++
		if e, _, _ := add.Call(handle, uintptr(unsafe.Pointer(h)), sz); e != 0 {
			http.Error(w, "Audio", 503)
			return
		}
	}
	if e, _, _ := mm.NewProc("waveInStart").Call(handle); e != 0 {
		http.Error(w, "Audio", 503)
		return
	}
	w.Header().Set("Content-Type", "application/octet-stream")
	flusher := w.(http.Flusher)
	flusher.Flush()
	ticker := time.NewTicker(15 * time.Millisecond)
	defer ticker.Stop()
	i := 0
	last := time.Now()
	for {
		select {
		case <-r.Context().Done():
			return
		case <-ticker.C:
			h := &headers[i]
			if h.flags&1 == 0 {
				if time.Since(last) > 4*time.Second {
					return
				}
				continue
			}
			last = time.Now()
			if h.recorded != 2048 {
				return
			}
			if _, err := w.Write(frames[i][:]); err != nil {
				return
			}
			flusher.Flush()
			if e, _, _ := add.Call(handle, uintptr(unsafe.Pointer(h)), sz); e != 0 {
				return
			}
			i = (i + 1) % n
		}
	}
}
