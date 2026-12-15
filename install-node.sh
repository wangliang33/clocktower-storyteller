#!/bin/sh
set -eu
cd "$(dirname "$0")"
case "$(uname -s)" in Darwin) task_os=darwin;; Linux) task_os=linux;; *) printf '%s\n' '此脚本支持 macOS/Linux，Windows 请使用 start.bat'; exit 1;; esac
case "$(uname -m)" in arm64|aarch64) task_arch=arm64;; x86_64|amd64) task_arch=x64;; *) printf '%s\n' '当前 CPU 架构不支持自动安装'; exit 1;; esac
task_version=v24.24.0
task_name="node-$task_version-$task_os-$task_arch"
task_dir="$PWD/.local/node"
mkdir -p "$task_dir"
task_tmp=$(mktemp -d)
trap 'rm -rf "$task_tmp"' EXIT HUP INT TERM
printf '%s\n' '正在安装项目内的 Node.js LTS，不修改系统环境……'
task_base="https://nodejs.org/dist/$task_version"
curl --fail --location --retry 2 --connect-timeout 15 --max-time 300 "$task_base/$task_name.tar.gz" -o "$task_tmp/$task_name.tar.gz"
curl --fail --location --retry 2 --max-time 60 "$task_base/SHASUMS256.txt" -o "$task_tmp/SHASUMS256.txt"
task_expected=$(awk -v name="$task_name.tar.gz" '$2==name {print $1}' "$task_tmp/SHASUMS256.txt")
if command -v shasum >/dev/null 2>&1; then task_actual=$(shasum -a 256 "$task_tmp/$task_name.tar.gz" | cut -d ' ' -f 1); else task_actual=$(sha256sum "$task_tmp/$task_name.tar.gz" | cut -d ' ' -f 1); fi
[ -n "$task_expected" ] && [ "$task_expected" = "$task_actual" ] || { printf '%s\n' '下载校验失败，请重试。'; exit 1; }
tar -xzf "$task_tmp/$task_name.tar.gz" -C "$task_dir" --strip-components=1
"$task_dir/bin/node" --version
