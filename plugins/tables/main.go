package main

/*#include <stdlib.h>*/
import "C"
import (
	"encoding/json"
	"strconv"
	"strings"
	"unsafe"
)

//export ModuleInvoke
func ModuleInvoke(input *C.char) *C.char {
	var q struct {
		Action string         `json:"action"`
		Entity string         `json:"entity"`
		Data   map[string]any `json:"data"`
	}
	if json.Unmarshal([]byte(C.GoString(input)), &q) != nil {
		return C.CString(`{"error":"некорректный JSON"}`)
	}
	result := map[string]any{"ok": true, "module": "tables"}
	if q.Action == "validate" {
		for col, v := range q.Data {
			val := strings.TrimSpace(toString(v))
			switch col {
			case "school_grade":
				n, e := strconv.Atoi(val)
				if e != nil || n < 1 || n > 11 {
					result["error"] = "класс должен быть от 1 до 11"
				}
			case "priority":
				n, e := strconv.Atoi(val)
				if e != nil || n < 1 || n > 5 {
					result["error"] = "приоритет должен быть от 1 до 5"
				}
			case "email":
				if !strings.Contains(val, "@") || strings.Contains(val, " ") {
					result["error"] = "некорректный email"
				}
			case "participation_format", "event_format":
				if val != "online" && val != "offline" {
					result["error"] = "формат: online или offline"
				}
			}
		}
	}
	b, _ := json.Marshal(result)
	return C.CString(string(b))
}
func toString(v any) string {
	if v == nil {
		return ""
	}
	return strings.TrimSpace(strings.ReplaceAll(strings.TrimSpace(stringify(v)), "\n", " "))
}
func stringify(v any) string {
	switch z := v.(type) {
	case string:
		return z
	default:
		b, _ := json.Marshal(z)
		return string(b)
	}
}

//export ModuleFree
func ModuleFree(p *C.char) { C.free(unsafe.Pointer(p)) }
func main()                {}
