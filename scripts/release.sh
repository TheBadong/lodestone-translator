#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [ "$#" -ne 1 ]; then
  echo "Usage: $0 v<manifest-version>" >&2
  exit 1
fi

tag=$1
version=$(python3 -c 'import json; print(json.load(open("manifest.json", encoding="utf-8"))["version"])')
if [ "$tag" != "v$version" ]; then
  echo "Tag must match manifest version: v$version" >&2
  exit 1
fi

if [ -n "$(git status --porcelain --untracked-files=normal)" ]; then
  echo "Commit or otherwise resolve all working-tree changes before releasing." >&2
  exit 1
fi

head_commit=$(git rev-parse --verify 'HEAD^{commit}')
tag_commit=$(git rev-parse --verify "refs/tags/$tag^{commit}")
if [ "$head_commit" != "$tag_commit" ]; then
  echo "The local tag $tag must point to HEAD." >&2
  exit 1
fi

repo=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
remote_commit=$(gh api "repos/$repo/commits/$tag" --jq .sha)
if [ "$remote_commit" != "$tag_commit" ]; then
  echo "The tag $tag on $repo does not match the local tag." >&2
  exit 1
fi

python3 scripts/build.py
gh release create "$tag" \
  dist/lodestone-translator-chrome.zip \
  dist/lodestone-translator-firefox.zip \
  --repo "$repo" --verify-tag --generate-notes
