// Local integration harness. Supply the path to the Spanish Vosk model in VOSK_ES.
package main

import (
	"bytes"
	"fmt"
	"os"
	"os/exec"
	"strings"
	"time"
)

func main() {
	dir, _ := os.MkdirTemp("", "odonira")
	defer os.RemoveAll(dir)
	url, closeApp, err := serve(dir, func(k string, b []byte) string {
		if k == "ask" {
			return "0"
		}
		c := exec.Command("python", "-c", `
import os,vosk,json,sys
vosk.SetLogLevel(-1)
model=vosk.Model(os.environ['VOSK_ES'])
r=vosk.KaldiRecognizer(model,16000,json.dumps(open('grammar.txt').read().splitlines(),ensure_ascii=False))
r.AcceptWaveform(sys.stdin.buffer.read())
print("V:"+json.loads(r.FinalResult())['text'])
`)
		c.Stdin = bytes.NewReader(b)
		text, err := c.Output()
		if err != nil {
			return "!model"
		}
		return strings.TrimSpace(string(text))
	})
	if err != nil {
		panic(err)
	}
	defer closeApp()
	fmt.Println(url)
	os.WriteFile("/tmp/odourl", []byte(url), 0600)
	time.Sleep(time.Second * 75)
}
