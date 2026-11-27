package main

/*#include <stdlib.h>*/
import "C"
import (
	"encoding/json"
	"unicode"
	"unsafe"
)

//export ModuleInvoke
func ModuleInvoke(input *C.char) *C.char {
	var req struct {
		Action      string `json:"action"`
		NewPassword string `json:"newPassword"`
	}
	if json.Unmarshal([]byte(C.GoString(input)), &req) != nil {
		return C.CString(`{"error":"некорректный JSON"}`)
	}
	out := map[string]any{"ok": true, "module": "utilities"}
	if req.Action == "check-password" {
		n := 0
		hasLetter, hasDigit := false, false
		for _, r := range req.NewPassword {
			n++
			if unicode.IsLetter(r) {
				hasLetter = true
			}
			if unicode.IsDigit(r) {
				hasDigit = true
			}
		}
		if n < 10 || !hasLetter || !hasDigit {
			out = map[string]any{"error": "новый пароль: минимум 10 символов, хотя бы одна буква и цифра"}
		}
	}
	b, _ := json.Marshal(out)
	return C.CString(string(b))
}

//export ModuleFree
func ModuleFree(p *C.char) { C.free(unsafe.Pointer(p)) }
func main()                {}
