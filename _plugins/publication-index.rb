require 'json'
require 'nokogiri'

# Derive citations from the public bibliography, so unpublished BibTeX entries
# cannot appear here and the list follows the publication page's ordering.
Jekyll::Hooks.register :site, :post_render do |site|
  index = site.pages.find { |page| page.url == '/llms.txt' }
  page = site.pages.find { |item| item.url == '/publications/' }
  next unless index && page && page.output
  next if page.data['noindex'] || page.data['sitemap'] == false || page.data['published'] == false

  document = Nokogiri::HTML(page.output, nil, 'UTF-8')
  citations = document.css('script[type="application/ld+json"]').filter_map do |script|
    work = JSON.parse(script.text)
    next unless %w[ScholarlyArticle Thesis].include?(work['@type'])

    title = work.fetch('name').gsub(/[\[\]]/) { |c| "\\#{c}" }
    authors = work.fetch('author').map { |author| author.fetch('name') }.join(', ')
    source = [work.dig('isPartOf', 'name'), work['datePublished']].compact.join(', ')
    links = Array(work['identifier']).filter_map do |id|
      prefix = { 'arXiv' => 'https://arxiv.org/abs/', 'DOI' => 'https://doi.org/' }[id['propertyID']]
      "[#{id['propertyID']}](#{prefix}#{id['value']})" if prefix
    end
    links << "[Record](#{work['url']})" if links.empty? && work['url'] != work['mainEntityOfPage']
    "- [#{title}](#{work.fetch('mainEntityOfPage')}): #{authors} (#{source}). #{links.join(' ')}".rstrip
  end
  next if citations.empty?

  index.output = "#{index.output.rstrip}\n\n## Publications\n\n#{citations.join("\n")}\n"
end
