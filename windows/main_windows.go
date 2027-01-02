package main

import (
	"encoding/json"
	"fmt"
	view "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
	"math"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"unsafe"
)

var mu sync.Mutex
var model uintptr
var vosk = windows.NewLazyDLL("libvosk.dll")

func native(mode string, buf []byte) (out string) {
	mu.Lock()
	defer mu.Unlock()
	defer func() {
		if recover() != nil {
			out = "!model"
		}
	}()
	if mode == "ask" {
		input := append(buf, 0)
		code, _, _ := ask.Call(uintptr(unsafe.Pointer(&input[0])))
		runtime.KeepAlive(input)
		return fmt.Sprint(int32(code))
	}
	if len(buf) < 6400 || len(buf)%2 != 0 {
		return ""
	}
	if model == 0 {
		file, _ := windows.BytePtrFromString("es042")
		model, _, _ = vosk.NewProc("vosk_model_new").Call(uintptr(unsafe.Pointer(file)))
		runtime.KeepAlive(file)
	}
	if model == 0 {
		return "!model"
	}
	grammar, _ := json.Marshal(strings.Split(strings.TrimSpace(words), "\n"))
	g := append(grammar, 0)
	rec, _, _ := vosk.NewProc("vosk_recognizer_new_grm").Call(model, uintptr(math.Float32bits(16000)), uintptr(unsafe.Pointer(&g[0])))
	runtime.KeepAlive(g)
	if rec == 0 {
		return "!model"
	}
	defer vosk.NewProc("vosk_recognizer_free").Call(rec)
	vosk.NewProc("vosk_recognizer_set_words").Call(rec, 1)
	vosk.NewProc("vosk_recognizer_accept_waveform").Call(rec, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	ptr, _, _ := vosk.NewProc("vosk_recognizer_final_result").Call(rec)
	var v struct {
		Text   string
		Result []struct {
			Word string
			Conf float64
		}
	}
	if ptr != 0 {
		json.Unmarshal([]byte(windows.BytePtrToString((*byte)(unsafe.Pointer(ptr)))), &v)
	}
	ok := len(v.Result) > 0 && !strings.Contains(v.Text, "[unk]")
	for _, w := range v.Result {
		if w.Conf < 0.76 && w.Word != "y" {
			ok = false
		}
	}
	if ok {
		return "V:" + v.Text
	}
	ptr, _, _ = hear.Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)/2))
	runtime.KeepAlive(buf)
	if ptr == 0 {
		return "!model"
	}
	return strings.TrimSpace(windows.BytePtrToString((*byte)(unsafe.Pointer(ptr))))
}

var ask, hear *windows.LazyProc

func problem(msg string) {
	windows.MessageBox(0, windows.StringToUTF16Ptr(msg), windows.StringToUTF16Ptr("Odonira"), 0x10)
}
func main() {
	runtime.LockOSThread()
	exe, _ := os.Executable()
	dir := filepath.Dir(exe)
	os.Chdir(dir)
	name := windows.StringToUTF16Ptr("Local\\OdoniraWindows01")
	lock, err := windows.CreateMutex(nil, false, name)
	if err != nil {
		problem("Odonira ya está abierta o no pudo iniciarse.")
		return
	}
	defer windows.CloseHandle(lock)
	vosk = windows.NewLazyDLL(filepath.Join(dir, "libvosk.dll"))
	ask = windows.NewLazyDLL(filepath.Join(dir, "intent.dll")).NewProc("infer")
	hear = windows.NewLazyDLL(filepath.Join(dir, "voice.dll")).NewProc("hear")
	root := filepath.Join(os.Getenv("LOCALAPPDATA"), "Odonira", "Datos")
	if os.MkdirAll(root, 0700) != nil {
		problem("No se pudo abrir la carpeta local.")
		return
	}
	url, closeApp, err := serve(root, native)
	if err != nil {
		problem("No se pudo iniciar el almacenamiento local.")
		return
	}
	defer closeApp()
	w := view.NewWithOptions(view.WebViewOptions{DataPath: filepath.Join(root, "WebView"), AutoFocus: true, WindowOptions: view.WindowOptions{Title: "Odonira · Consulta local", IconId: 1, Width: 1180, Height: 790, Center: true}})
	if w == nil {
		problem("Instala Microsoft Edge WebView2 Runtime.")
		return
	}
	defer w.Destroy()
	w.Navigate(url)
	w.Run()
}
