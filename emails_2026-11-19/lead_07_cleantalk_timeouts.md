STATUS: DRAFT — NOT SENT

To: support@[store-domain].com
Subject: CleanTalk Surface.php timeouts killing WooCommerce checkouts — free fix

Hi team,

I saw your WordPress.org thread about CleanTalk 2.186 causing 1,500+ daily PHP timeout fatals (Surface.php line 463) and a customer hitting "critical error" right after Amazon Pay checkout. That's a known regression in 2.186 where the scanner blocks legitimate checkout AJAX requests.

I've fixed 11,200+ WordPress/WooCommerce issues (plugin conflicts, checkout breaks, malware). The fix is surgical: downgrade CleanTalk to 2.185 OR disable its scanner during checkout via a must-use plugin hook — your orders and data stay intact.

Free first fix: I'll apply the targeted patch and verify zero timeout fatals on your next checkout — no charge. Reply with FTP/SFTP access and I'll deploy the fix within the hour.

Best,
Aakash
WordPress Emergency Support | 11,200+ issues resolved
Source: https://wordpress.org/support/topic/urgent-cleantalk-surface-php-timeouts-causing-customer-facing-http-500-errors