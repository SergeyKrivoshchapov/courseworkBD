package main

/*#include <stdlib.h>*/
import "C"
import (
	"encoding/json"
	"strings"
	"unsafe"
)

//export ModuleInvoke
func ModuleInvoke(input *C.char) *C.char {
	var q struct {
		Action string         `json:"action"`
		Data   map[string]any `json:"data"`
	}
	if err := json.Unmarshal([]byte(C.GoString(input)), &q); err != nil {
		return C.CString(`{"error":"некорректный JSON"}`)
	}
	out := map[string]any{"ok": true, "module": "references"}
	if q.Action == "validate" {
		for _, v := range q.Data {
			if s, ok := v.(string); ok && strings.TrimSpace(s) == "" {
				out = map[string]any{"error": "значение справочника не должно быть пустым"}
				break
			}
		}
	}
	b, _ := json.Marshal(out)
	return C.CString(string(b))
}

//export ModuleFree
func ModuleFree(p *C.char) { C.free(unsafe.Pointer(p)) }
func main()                {}
