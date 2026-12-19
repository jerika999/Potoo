SHELL := /bin/bash
.PHONY: build run test install

build:
	bash scripts/build.sh

run: build
	open build/Snipurr.app

test: build
	build/Snipurr.app/Contents/MacOS/Snipurr --self-test

install: build
	mkdir -p "$(HOME)/Applications"
	ditto build/Snipurr.app "$(HOME)/Applications/Snipurr.app"
	open "$(HOME)/Applications/Snipurr.app"
