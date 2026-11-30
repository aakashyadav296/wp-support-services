STATUS: DRAFT — NOT SENT

To: support@optimumbrokers.co.uk
Subject: WordPress URL change — free diagnosis for optimumbrokers.co.uk

Hi there,

I found your Reddit post (r/WordPress) about the URL change from optimumbrokers.co.uk to crownline-international.com — changing the WordPress siteurl and home settings and now losing access to the admin dashboard is one of the most common (and fixable) WordPress issues. The site redirects to "This site can't be reached" and neither the old nor new URL loads the admin area.

Here's the standard recovery: if you have database access (phpMyAdmin or cPanel → Databases → phpMyAdmin), go to the wp_options table and set siteurl and home back to the original domain (optimumbrokers.co.uk). If you don't have database access, your hosting support can do this in 2 minutes once you explain you changed the WordPress URL settings and locked yourself out.

Free first fix: I'll guide you through the exact SQL (or ask your hosting support to run it), or if you have FTP I can give you a wp-config.php workaround to regain admin access. Reply with your hosting control panel details or "I have phpMyAdmin access" and I'll take you through it step by step.

Best,
Aakash
WordPress Emergency Support | 11,200+ issues resolved
Source: https://reddit.com/r/Wordpress/comments/1ii8fsg/need_help_i_have_made_a_very_bad_error