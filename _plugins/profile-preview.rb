Jekyll::Hooks.register :site, :post_write do |site|
  home = site.pages.find { |page| page.url == '/' }
  portrait = home&.data&.dig('profile', 'image')
  next unless portrait && site.config['og_image'] == '/assets/img/prof_pic-share.jpg'

  source = site.in_source_dir('assets/img', portrait)
  target = site.in_dest_dir(site.config['og_image'])
  # Keep the face in the top of the portrait. Widen only the outer 40 pixels
  # of brickwork on each side so the center keeps its original proportions.
  args = [
    source, '-auto-orient', '-resize', '840x', '-gravity', 'North', '-extent', '840x630',
    '(', '-clone', '0', '-gravity', 'West', '-crop', '40x630+0+0', '-resize', '220x630!', ')',
    '(', '-clone', '0', '-gravity', 'Center', '-crop', '760x630+0+0', ')',
    '(', '-clone', '0', '-gravity', 'East', '-crop', '40x630+0+0', '-resize', '220x630!', ')',
    '-delete', '0', '+repage', '+append', '-strip', '-quality', '90', target
  ]
  success = system('magick', *args)
  success = system('convert', *args) if success.nil? # ImageMagick 6
  raise Jekyll::Errors::FatalException, "Could not generate the sharing preview from #{source}" unless success
end
