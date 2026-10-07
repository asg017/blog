SRC_DIR := posts/2024
DIST_DIR := dist/2024

serve:
	open http://localhost:8000
	uv run -m http.server -d dist
site:
	deno run \
		--allow-read=.,../sqlite-vec/dist/.wasm/sqlite3.wasm \
		--allow-write=. \
		--allow-env=VSCODE_TEXTMATE_DEBUG \
		--allow-run \
		build.tsx

site-watch:
	watchexec --ignore dist/ --ignore '**/node_modules/**' -- make site

weeknotes:
	deno run --allow-read=posts --allow-write=posts scripts/new-weeknotes.ts

clean:
	rm -f $(DIST_DIR)/*.html
