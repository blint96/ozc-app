#!/bin/sh
# REQ-OPS-003: migracje przy starcie kontenera app.
set -e
echo '{"level":"info","msg":"prisma migrate deploy"}'
node /opt/prisma-cli/node_modules/prisma/build/index.js migrate deploy --schema=./prisma/schema.prisma
exec "$@"
