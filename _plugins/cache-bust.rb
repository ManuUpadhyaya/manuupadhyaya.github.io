require 'digest/md5'

module Jekyll
  module CacheBust
    def bust_file_cache(url)
      path = url[url.index('assets/')..]
      "#{url}?#{Digest::MD5.file(path).hexdigest}"
    end

    def bust_css_cache(url)
      sources = Dir['_sass/**/*'].select { |path| File.file?(path) }
      sources << 'assets/css/main.scss'
      sources << 'purgecss.config.js' if File.file?('purgecss.config.js')
      digest = Digest::MD5.new
      sources.sort.each { |path| digest.file(path) }
      "#{url}?#{digest.hexdigest}"
    end
  end
end

Liquid::Template.register_filter(Jekyll::CacheBust)
