SHELL := /bin/bash
.PHONY: build run test install

build:
	bash scripts/build.sh

run: build
	open build/Potoo.app

test: build
	build/Potoo.app/Contents/MacOS/Potoo --self-test

install: build
	mkdir -p "$(HOME)/Applications"
	ditto build/Potoo.app "$(HOME)/Applications/Potoo.app"
	open "$(HOME)/Applications/Potoo.app"
