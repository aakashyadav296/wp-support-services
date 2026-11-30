STATUS: DRAFT — NOT SENT

To: manager@smalltechbusiness.com
Subject: "Error establishing a database connection" — free diagnosis for smalltechbusiness.com

Hi there,

I saw your Reddit post (r/Hosting) about smalltechbusiness.com — your site shows "Error establishing a database connection" and the web company that built it won't give you cPanel access so you can fix it yourself. This is frustrating and common: the database host credentials in wp-config.php may have changed, the database user may have been removed, or the database service may have stopped after a hosting migration.

Here's the fastest path: if you can get your current hosting provider to (1) confirm the database name, user, and password, or (2) spin up a fresh database and migrate the wp-content folder, the site can be back online. Alternatively, if you have FTP access, renaming the plugins folder to `plugins_disabled` often lets the site load with just the theme — which is enough to diagnose whether a plugin caused the disconnect.

Free first fix: I'll tell you exactly which file to rename, which wp-config.php lines to check, and the precise questions to ask your hosting provider ("what are the database host/name/user/password?" "is the database service running?"). Reply with your hosting provider name and whether you have FTP/cPanel access, and I'll give you the step-by-step script within the hour.

Best,
Aakash
WordPress Emergency Support | 11,200+ issues resolved
Source: https://reddit.com/r/Hosting/comments/4bmjd3/moving_my_companys_wordpress_to_a_different_host/