# The site as one package, for a host like Fly.io (docs/hosting.md): Node.js,
# the code, and the built page. No key and no saved game go in: .dockerignore
# lets in only what's listed there.

FROM node:22-slim
WORKDIR /app
COPY . .

# Exactly the versions in package-lock.json, then the page into packages/viewer/dist.
# Only what the server and the page need: his videos are made on another computer
# (the video worker), and what that takes is big.
RUN npm ci --include-workspace-root -w @kimi-mando/server -w @kimi-mando/viewer && npm run build

# The host mounts the lasting disk on /data, owned by the administrator. So this
# gives it to the ordinary user "node", and then becomes that user: the program
# that strangers can reach never runs as the administrator.
# "exec" makes the server the main program, so the host's stop signal reaches it and it saves.
CMD ["sh", "-c", "chown -R node:node /data && exec setpriv --reuid=node --regid=node --init-groups node --import tsx packages/server/src/main.ts --open --data /data"]
