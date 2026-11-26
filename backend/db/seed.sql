-- Data awal paket (masuk lewat seeder, bukan hardcode di UI). Aman dijalankan berulang.
INSERT INTO packages (name, price, description, capacity, size, decoration_detail, setup_estimate, is_popular)
SELECT * FROM (VALUES
 ('Silver Wedding', 8500000, 'Paket hemat dengan tenda rapi dan dekorasi basic untuk acara intimate.', 100, '4 x 12 meter', 'Dekorasi basic', '4-6 jam', FALSE),
 ('Gold Wedding', 12500000, 'Paket favorit dengan dekorasi premium, backdrop, dan lampu dekoratif.', 150, '6 x 12 meter', 'Dekorasi premium dengan backdrop', '6-8 jam', TRUE),
 ('Platinum Wedding', 18500000, 'Paket mewah lengkap dengan pelaminan, lighting premium, dan dekorasi bunga.', 250, '8 x 15 meter', 'Dekorasi luxury dengan bunga segar', '8-12 jam', FALSE)
) AS v(name, price, description, capacity, size, decoration_detail, setup_estimate, is_popular)
WHERE NOT EXISTS (SELECT 1 FROM packages);

INSERT INTO package_features (package_id, name, is_included, sort_order)
SELECT p.id, f.name, f.inc, f.ord FROM packages p
JOIN (VALUES
 ('Silver Wedding','Tenda 4 x 12 meter',TRUE,1),('Silver Wedding','Dekorasi basic',TRUE,2),('Silver Wedding','Meja tamu',TRUE,3),
 ('Silver Wedding','Kursi 100 orang',TRUE,4),('Silver Wedding','Lampu standar',TRUE,5),('Silver Wedding','Karpet',TRUE,6),
 ('Silver Wedding','Instalasi',TRUE,7),('Silver Wedding','Bongkar setelah acara',TRUE,8),
 ('Silver Wedding','Pelaminan',FALSE,9),('Silver Wedding','Dekorasi bunga',FALSE,10),
 ('Gold Wedding','Tenda 6 x 12 meter',TRUE,1),('Gold Wedding','Dekorasi premium',TRUE,2),('Gold Wedding','Kursi 150 orang',TRUE,3),
 ('Gold Wedding','Meja tamu',TRUE,4),('Gold Wedding','Lampu dekoratif',TRUE,5),('Gold Wedding','Karpet premium',TRUE,6),
 ('Gold Wedding','Backdrop',TRUE,7),('Gold Wedding','Instalasi',TRUE,8),('Gold Wedding','Bongkar setelah acara',TRUE,9),
 ('Gold Wedding','Dekorasi bunga',FALSE,10),
 ('Platinum Wedding','Tenda 8 x 15 meter',TRUE,1),('Platinum Wedding','Dekorasi luxury',TRUE,2),('Platinum Wedding','Kursi 250 orang',TRUE,3),
 ('Platinum Wedding','Meja tamu',TRUE,4),('Platinum Wedding','Lighting premium',TRUE,5),('Platinum Wedding','Karpet premium',TRUE,6),
 ('Platinum Wedding','Pelaminan',TRUE,7),('Platinum Wedding','Backdrop',TRUE,8),('Platinum Wedding','Dekorasi bunga',TRUE,9),
 ('Platinum Wedding','Instalasi',TRUE,10),('Platinum Wedding','Bongkar setelah acara',TRUE,11)
) AS f(pname, name, inc, ord) ON f.pname = p.name
WHERE NOT EXISTS (SELECT 1 FROM package_features);
