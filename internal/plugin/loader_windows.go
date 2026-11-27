//go:build windows

package plugin

import (
	"encoding/json"
	"errors"
	"fmt"
	"syscall"
	"unsafe"
)

type Module struct{ invoke, free *syscall.LazyProc }

func Load(path string) (*Module, error) {
	l := syscall.NewLazyDLL(path)
	i := l.NewProc("ModuleInvoke")
	f := l.NewProc("ModuleFree")
	if err := i.Find(); err != nil {
		return nil, err
	}
	if err := f.Find(); err != nil {
		return nil, err
	}
	return &Module{i, f}, nil
}
func (m *Module) Invoke(v any) (map[string]any, error) {
	b, e := json.Marshal(v)
	if e != nil {
		return nil, e
	}
	s := append(b, 0)
	r, _, _ := m.invoke.Call(uintptr(unsafe.Pointer(&s[0])))
	if r == 0 {
		return nil, errors.New("DLL returned NULL")
	}
	defer m.free.Call(r)
	buf := make([]byte, 0, 2048)
	for j := uintptr(0); j < 4*1024*1024; j++ {
		x := *(*byte)(unsafe.Pointer(r + j))
		if x == 0 {
			break
		}
		buf = append(buf, x)
	}
	var out map[string]any
	if err := json.Unmarshal(buf, &out); err != nil {
		return nil, err
	}
	if msg, ok := out["error"].(string); ok {
		return nil, fmt.Errorf("%s", msg)
	}
	return out, nil
}
