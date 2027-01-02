package main

import (
	"fmt"
	"golang.org/x/sys/windows"
	"os"
	"path/filepath"
	"testing"
)

func TestVoice(t *testing.T) {
	dir, _ := os.Getwd()
	vosk = windows.NewLazyDLL(filepath.Join(dir, "libvosk.dll"))
	ask = windows.NewLazyDLL(filepath.Join(dir, "intent.dll")).NewProc("infer")
	hear = windows.NewLazyDLL(filepath.Join(dir, "voice.dll")).NewProc("hear")
	for _, file := range []string{"0", "1", "2", "3", "4", "5", "6", "7"} {
		b, e := os.ReadFile("../../engines/test/" + file + ".pcm")
		if e != nil {
			t.Fatal(e)
		}
		text := native("hear", append(b, make([]byte, 19200)...))
		fmt.Println(file, text)
		if text == "!model" {
			t.Fatal(text)
		}
	}
	t.Log("Qwen", native("ask", []byte("quiero mirar los dientes de arriba")))
}
