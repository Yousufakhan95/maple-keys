package main

import (
	"go/ast"
	"go/parser"
	"go/token"
	"go/types"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"

	"go.uber.org/nilaway"
	"go.uber.org/nilaway/config"
	"golang.org/x/tools/go/analysis"
	"golang.org/x/tools/go/analysis/multichecker"
	"golang.org/x/tools/go/types/typeutil"
)

func main() {
	policy := &analysis.Analyzer{
		Name: "backend",
		Doc:  "check backend safety rules and binding names",
		Run:  checkBackend,
	}
	noComments := &analysis.Analyzer{
		Name: "nocomments",
		Doc:  "reject all Go source comments",
		Run:  checkComments,
	}
	multichecker.Main(policy, noComments, config.Analyzer, nilaway.Analyzer)
}

func checkComments(pass *analysis.Pass) (any, error) {
	files := slices.Clip(pass.Files)
	for _, name := range pass.IgnoredFiles {
		if filepath.Ext(name) != ".go" {
			continue
		}
		src, err := pass.ReadFile(name)
		if err != nil {
			return nil, err
		}
		file, err := parser.ParseFile(pass.Fset, name, src, parser.ParseComments|parser.SkipObjectResolution)
		if err != nil {
			return nil, err
		}
		files = append(files, file)
	}
	for _, file := range files {
		for _, group := range file.Comments {
			for _, comment := range group.List {
				pass.Reportf(comment.Pos(), "comments are not allowed in backend Go code")
			}
		}
	}
	return nil, nil
}

func checkBackend(pass *analysis.Pass) (any, error) {
	names := regexp.MustCompile(`^[a-zA-Z][a-zA-Z0-9]*_[a-z][a-zA-Z0-9]*_[a-z][a-zA-Z0-9]*$`)
	for _, file := range pass.Files {
		ast.PreorderStack(file, nil, func(node ast.Node, stack []ast.Node) bool {
			switch n := node.(type) {
			case *ast.CallExpr:
				if fn, ok := typeutil.Callee(pass.TypesInfo, n).(*types.Func); ok && isBlocking(fn) {
					requireContext(pass, stack, n.Pos())
				}
			case *ast.SendStmt:
				requireContext(pass, stack, n.Pos())
			case *ast.UnaryExpr:
				if n.Op == token.ARROW {
					requireContext(pass, stack, n.Pos())
				}
			case *ast.GoStmt:
				pass.Reportf(n.Pos(), "use errgroup.WithContext and return the result of Wait")
			case *ast.GenDecl:
				if n.Tok == token.VAR && len(stack) == 1 {
					pass.Reportf(n.Pos(), "inject dependencies instead of declaring package variables")
				}
			case *ast.ImportSpec:
				if path, err := strconv.Unquote(n.Path.Value); err == nil && path == "reflect" {
					pass.Reportf(n.Pos(), "use typed operations instead of reflect")
				}
			case *ast.InterfaceType:
				if len(n.Methods.List) == 0 {
					pass.Reportf(n.Pos(), "replace interface{} with a concrete type or a type parameter")
				}
			case *ast.Ident:
				checkIdentifier(pass, n, stack, names)
			}
			return true
		})
	}
	return nil, nil
}

func isBlocking(fn *types.Func) bool {
	if fn.Pkg() == nil {
		return false
	}
	switch fn.Pkg().Path() {
	case "os":
		switch fn.Name() {
		case "Open", "OpenFile", "OpenRoot", "OpenInRoot", "Create", "CreateTemp",
			"Read", "ReadAt", "ReadFile", "ReadDir", "Readlink", "Write", "WriteAt", "WriteFile",
			"Stat", "Lstat", "Mkdir", "MkdirAll", "MkdirTemp", "Remove", "RemoveAll", "Rename", "Sync":
			return true
		}
	case "io", "io/fs":
		switch fn.Name() {
		case "Open", "Read", "ReadAll", "ReadFull", "ReadDir", "ReadFile", "Write", "WriteString", "Copy", "CopyN", "Stat", "WalkDir":
			return true
		}
	case "time":
		return fn.Name() == "Sleep"
	}
	return false
}

func requireContext(pass *analysis.Pass, stack []ast.Node, pos token.Pos) {
	if len(stack) < 2 {
		return
	}
	fn, ok := stack[1].(*ast.FuncDecl)
	if !ok || inMain(pass, stack) {
		return
	}
	params := fn.Type.Params.List
	if len(params) > 0 && types.Unalias(pass.TypesInfo.TypeOf(params[0].Type)).String() == "context.Context" {
		return
	}
	pass.Reportf(pos, "pass context.Context first to %s for blocking work", fn.Name.Name)
}

func checkIdentifier(pass *analysis.Pass, id *ast.Ident, stack []ast.Node, names *regexp.Regexp) {
	switch pass.TypesInfo.Defs[id].(type) {
	case *types.Var, *types.Const:
		if id.Name != "_" && !names.MatchString(id.Name) {
			pass.Reportf(id.Pos(), "name %q using businessLogic_developmentTrace_hierarchy", id.Name)
		}
	}

	obj := pass.TypesInfo.Uses[id]
	switch obj {
	case nil:
		return
	case types.Universe.Lookup("panic"):
		pass.Reportf(id.Pos(), "return an error instead of calling panic")
	case types.Universe.Lookup("any"):
		if !isTypeConstraint(id, stack) {
			pass.Reportf(id.Pos(), "any is allowed only as a generic constraint")
		}
	default:
		if obj.Pkg() != nil && obj.Pkg().Path() == "context" && obj.Name() == "Background" && !inMain(pass, stack) {
			pass.Reportf(id.Pos(), "context.Background is only allowed in main, propagate the caller's context")
		}
	}
}

func isTypeConstraint(id *ast.Ident, stack []ast.Node) bool {
	if len(stack) < 3 {
		return false
	}
	field, ok := stack[len(stack)-1].(*ast.Field)
	if !ok || field.Type != id {
		return false
	}
	list := stack[len(stack)-2]
	switch owner := stack[len(stack)-3].(type) {
	case *ast.FuncType:
		return owner.TypeParams == list
	case *ast.TypeSpec:
		return owner.TypeParams == list
	}
	return false
}

func inMain(pass *analysis.Pass, stack []ast.Node) bool {
	for i := len(stack) - 1; i >= 0; i-- {
		switch fn := stack[i].(type) {
		case *ast.FuncLit:
			return false
		case *ast.FuncDecl:
			return pass.Pkg.Name() == "main" && fn.Recv == nil && fn.Name.Name == "main"
		}
	}
	return false
}
