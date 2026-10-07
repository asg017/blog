dist: index.mjs ../../../shared/calendar-hero.mjs
	rm -rf $@ || true
	mkdir $@
	deno bundle --minify $< -o $@/index.js
