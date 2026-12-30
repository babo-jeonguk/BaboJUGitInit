#!/usr/bin/env bash
# Check the Markdown documents: links lead to files in the repository and never form a cycle,
# every document in docs/ can be reached, and no text contains a path in a home directory.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

git -c core.quotePath=false ls-files --cached --others --exclude-standard | sort -u |
  while IFS= read -r file; do
    if [ -f "$file" ]; then printf '%s\n' "$file"; fi
  done |
  LC_ALL=C awk '
    function report(message) { print message; failed = 1 }

    # Resolve a link target against the directory of the document that contains it.
    function resolve(from, target,    parts, count, i, kept, path) {
      if (target !~ /^\//) {
        path = from
        if (!sub(/\/[^\/]*$/, "/", path)) path = ""
        target = path target
      }
      count = split(target, parts, "/")
      kept = 0
      for (i = 1; i <= count; i++) {
        if (parts[i] == "" || parts[i] == ".") continue
        if (parts[i] == "..") { if (--kept < 0) return ".."; continue }
        parts[++kept] = parts[i]
      }
      path = ""
      for (i = 1; i <= kept; i++) path = path (i > 1 ? "/" : "") parts[i]
      return path == "" ? "." : path
    }

    function add_link(from, line, target,    path) {
      sub(/^[ \t]+/, "", target)
      if (sub(/^</, "", target)) sub(/>.*$/, "", target)
      else sub(/[ \t].*$/, "", target)
      sub(/[?#].*$/, "", target); gsub(/%20/, " ", target)
      # Other sites, and pages of the repository on GitHub, are not files.
      if (target == "" || target ~ /^[A-Za-z][A-Za-z0-9+.-]*:/) return
      if (target ~ /^\.\.\/\.\.\/(issues|security\/advisories)\/new$/) return
      path = resolve(from, target)
      if (path != "." && !(path in files) && !(path in directories))
        report(from ":" line ": the link to " target " leads to no file in the repository. Files that Git ignores do not count.")
      else if (path ~ /\.md$/ && !((from, path) in linked)) {
        linked[from, path] = 1
        links[from, ++link_count[from]] = path
      }
    }

    function read_document(path,    line, number, text, fence, mark, rest) {
      number = 0; fence = ""
      while ((getline line < path) > 0) {
        number++
        # A letter before the slash makes it part of a URL or of a path in the repository.
        if (match(" " line, /[^A-Za-z0-9._~-](\/home|\/Users|[A-Za-z]:\\Users)[\/\\][A-Za-z0-9._-]+/))
          report(path ":" number ": " substr(" " line, RSTART + 1, RLENGTH - 1) " is a path on one computer. Write it relative to the repository.")
        # A code block ends at a fence of the same character that is at least as long.
        if (match(line, /^[ \t>]*(```+|~~~+)/)) {
          mark = substr(line, RSTART, RLENGTH); gsub(/[ \t>]/, "", mark)
          rest = substr(line, RSTART + RLENGTH)
          if (fence == "") { fence = mark; continue }
          if (index(mark, fence) == 1 && rest ~ /^[ \t]*$/) { fence = ""; continue }
        }
        if (fence != "") continue
        text = line
        gsub(/`[^`]*`/, "", text)
        if (match(text, /^[ \t]*\[[^]]+\]:[ \t]*/)) { add_link(path, number, substr(text, RSTART + RLENGTH)); continue }
        while (match(text, /\]\([^)]*\)/)) {
          add_link(path, number, substr(text, RSTART + 2, RLENGTH - 3))
          text = substr(text, RSTART + RLENGTH)
        }
      }
      close(path)
    }

    function find_cycles(path, trail,    i, next_path) {
      state[path] = "open"
      for (i = 1; i <= link_count[path]; i++) {
        next_path = links[path, i]
        if (state[next_path] == "open")
          report("These links form a cycle, so remove one: " substr(trail " -> " next_path, index(" -> " trail " -> ", " -> " next_path " -> ")))
        else if (state[next_path] == "") find_cycles(next_path, trail " -> " next_path)
      }
      state[path] = "closed"
    }

    function reach(path,    i) {
      if (path in reached) return
      reached[path] = 1
      for (i = 1; i <= link_count[path]; i++) reach(links[path, i])
    }

    {
      files[$0] = 1
      if ($0 ~ /\.md$/) documents[++document_count] = $0
      path = $0
      while (sub(/\/[^\/]*$/, "", path)) directories[path] = 1
    }

    END {
      for (d = 1; d <= document_count; d++) read_document(documents[d])
      for (d = 1; d <= document_count; d++) if (state[documents[d]] == "") find_cycles(documents[d], documents[d])
      reach("AGENTS.md"); reach("README.md")
      for (d = 1; d <= document_count; d++) {
        path = documents[d]
        # Decision records are found by their directory.
        if ((path ~ /^docs\// && path !~ /^docs\/adr\//) || path ~ /(^|\/)GLOSSARY\.md$/)
          if (!(path in reached))
            report(path ": no link from AGENTS.md or README.md leads here. Link it from the document that should send readers here.")
      }
      exit failed
    }
  '
