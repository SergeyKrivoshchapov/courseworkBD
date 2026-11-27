//go:build linux

package plugin

/*
#cgo LDFLAGS: -ldl
#include <stdlib.h>
#include <dlfcn.h>
typedef char* (*call_fn)(char*);
typedef void (*free_fn)(char*);
static void* load_plugin(const char* path){return dlopen(path,RTLD_NOW|RTLD_LOCAL);}
static void* get_symbol(void* h,const char* s){return dlsym(h,s);}
static char* call_plugin(void* p,char* arg){return ((call_fn)p)(arg);}
static void free_plugin_str(void* p,char* s){((free_fn)p)(s);}
static char* dl_error(){return dlerror();}
*/
import "C"
import (
	"encoding/json"
	"fmt"
	"unsafe"
)

type Module struct {
	handle unsafe.Pointer
	invoke unsafe.Pointer
	free   unsafe.Pointer
	name   string
}

func Load(path string) (*Module, error) {
	p := C.CString(path)
	defer C.free(unsafe.Pointer(p))
	h := C.load_plugin(p)
	if h == nil {
		return nil, fmt.Errorf("dlopen %s: %s", path, C.GoString(C.dl_error()))
	}
	i := C.CString("ModuleInvoke")
	f := C.CString("ModuleFree")
	defer C.free(unsafe.Pointer(i))
	defer C.free(unsafe.Pointer(f))
	iv := C.get_symbol(h, i)
	fr := C.get_symbol(h, f)
	if iv == nil || fr == nil {
		return nil, fmt.Errorf("плагин %s не содержит ModuleInvoke/ModuleFree", path)
	}
	return &Module{h, iv, fr, path}, nil
}
func (m *Module) Invoke(v any) (map[string]any, error) {
	b, e := json.Marshal(v)
	if e != nil {
		return nil, e
	}
	c := C.CString(string(b))
	defer C.free(unsafe.Pointer(c))
	res := C.call_plugin(m.invoke, c)
	if res == nil {
		return nil, fmt.Errorf("плагин %s вернул NULL", m.name)
	}
	defer C.free_plugin_str(m.free, res)
	var val map[string]any
	if err := json.Unmarshal([]byte(C.GoString(res)), &val); err != nil {
		return nil, err
	}
	if v, ok := val["error"].(string); ok && v != "" {
		return nil, fmt.Errorf("%s", v)
	}
	return val, nil
}
