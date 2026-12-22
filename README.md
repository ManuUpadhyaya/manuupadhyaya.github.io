# [Manu Upadhyaya](https://manuupadhyaya.github.io)

Run `docker compose up` and open <http://localhost:8080>. Use `docker compose up --build` after changing the image or dependencies.

## Editing

- Pages, news and posts live in `_pages/`, `_news/` and `_posts/`. Previews include drafts marked `published: false`.
- Edit publications in `_bibliography/papers.bib` and replace the CV at `share/CV.pdf`.
- The build generates the sharing preview from `assets/img/photos/prof_pic.jpg`.

## Local build

With Ruby, Node.js and ImageMagick installed, run `bundle install` and `npm ci` once.

```sh
bundle exec jekyll serve --unpublished
```

Pushes to `main` deploy to GitHub Pages. [Lighthouse reports](lighthouse_results/) cover mobile and desktop.
