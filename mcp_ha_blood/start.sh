#!/bin/sh
set -eu
umask 077
install -d -m 700 -o 10001 -g 10001 /data/private
exec setpriv --reuid=10001 --regid=10001 --clear-groups --no-new-privs /server
