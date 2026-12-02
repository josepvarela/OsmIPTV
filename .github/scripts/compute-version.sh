#!/usr/bin/env bash
# Calcula la versión compartida por los releases de Android (APK) y Tizen (.wgt).
#
# La secuencia se guarda en tags internos osmiptv-version-vX.Y.Z.
#
# 1.0.0 -> ... -> 1.0.9 -> 1.1.0 -> ...
# Ambos workflows comparten el mismo tag interno para un mismo commit.
set -euo pipefail

START="${VERSION_START:-1.0.0}"
SEQUENCE_TAG_RE='^osmiptv-version-v[0-9]+\.[0-9]+\.[0-9]+$'
HEAD_SHA="$(git rev-parse HEAD)"

EXISTING="$(git tag --points-at "$HEAD_SHA" | grep -E "$SEQUENCE_TAG_RE" | sed 's/^osmiptv-version-v//' | sort -V | tail -n1 || true)"

if [ -n "$EXISTING" ]; then
  VERSION="$EXISTING"
  echo "Reutilizando la versión interna de este commit: $VERSION" >&2
else
  LAST="$(git tag --list 'osmiptv-version-v*' | grep -E "$SEQUENCE_TAG_RE" | sed 's/^osmiptv-version-v//' | sort -V | tail -n1 || true)"
  if [ -z "$LAST" ]; then
    VERSION="$START"
  else
    IFS=. read -r MA MI PA <<< "$LAST"
    if [ "$PA" -ge 9 ]; then
      MI=$((MI + 1))
      PA=0
    else
      PA=$((PA + 1))
    fi
    VERSION="$MA.$MI.$PA"
  fi
  # VERSION_START también funciona como piso: si la secuencia va por debajo
  # (p. ej. última 2.7.x y VERSION_START=3.0.0), la próxima versión salta a START.
  # Una vez creado el tag de START, la secuencia sigue normal (3.0.1, 3.0.2 ...).
  if [ "$(printf '%s\n%s\n' "$START" "$VERSION" | sort -V | tail -n1)" != "$VERSION" ]; then
    VERSION="$START"
  fi
  echo "Última versión de la secuencia: ${LAST:-ninguna} -> nueva versión: $VERSION" >&2
fi

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "APP_VERSION=$VERSION" >> "$GITHUB_ENV"
fi
echo "$VERSION"
