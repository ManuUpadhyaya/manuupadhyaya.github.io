---
layout: page
permalink: /software/
title: Software
description:
seo_description: Software projects by Manu Upadhyaya, including AutoLyap for automated Lyapunov-based convergence analysis of first-order methods.
nav: true
nav_order: 2.5
---

These are my software projects.

<div class="software">
<section class="software-entry" aria-labelledby="autolyap">
  <h2 id="autolyap"><a href="{{ site.data.autolyap.url }}">{{ site.data.autolyap.name }}</a></h2>
  <p>{{ site.data.autolyap.description }}</p>
  <div class="software-badges">
    <a class="software-stat" href="{{ site.data.autolyap.repository }}" data-software-stat-source="https://img.shields.io/github/stars/AutoLyap/AutoLyap.json">
      <span class="software-stat-label">GitHub stars</span>
      <span class="software-stat-value" role="status" aria-label="Count unavailable">—</span>
    </a>
    <a class="software-stat" href="https://pepy.tech/projects/autolyap?timeRange=threeMonths&amp;category=version&amp;includeCIDownloads=true&amp;granularity=daily&amp;viewType=line" data-software-stat-source="https://img.shields.io/pepy/dt/autolyap.json">
      <span class="software-stat-label">Downloads</span>
      <span class="software-stat-value" role="status" aria-label="Count unavailable">—</span>
    </a>
  </div>
</section>
</div>

<script defer src="{{ '/assets/js/software-stats.js' | relative_url | bust_file_cache }}"></script>
