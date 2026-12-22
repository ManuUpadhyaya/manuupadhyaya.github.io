FROM node:22-bookworm-slim AS node
FROM ruby:3.3-slim-bookworm

ENV EXECJS_RUNTIME=Node JEKYLL_ENV=production LANG=C.UTF-8
WORKDIR /srv/jekyll

RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential ca-certificates git imagemagick inotify-tools zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

COPY --from=node /usr/local/bin/node /usr/local/bin/
COPY --from=node /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

COPY Gemfile Gemfile.lock ./
RUN gem install --no-document bundler -v "$(awk 'END {print $1}' Gemfile.lock)" \
    && bundle install --no-cache

COPY bin/entry_point.sh /usr/local/bin/entry_point.sh
EXPOSE 8080 35729
CMD ["entry_point.sh"]
