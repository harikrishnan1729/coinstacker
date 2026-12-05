/* Coin face photos (see CREDITS.md). Served as image files; a page opened straight from disk cannot read
   pixels from files, so there the same pictures come from the larger embedded copy instead.
   Empty entries are coins drawn as engravings; they keep every photo on its own coin's number. */
'use strict';
if (location.protocol === 'file:') document.write('<script src="js/coin-faces-embedded.js"><\/script>');
else window.COIN_FACE_SOURCES = ["assets/coins/face-00.webp", "assets/coins/face-01.webp", "assets/coins/face-02.webp", "assets/coins/face-03.webp", "assets/coins/face-04.webp", "assets/coins/face-05.webp", "assets/coins/face-06.webp", "assets/coins/face-07.webp", "assets/coins/face-08.webp", "assets/coins/face-09.webp", "", "assets/coins/face-10.webp", "assets/coins/face-11.webp", "", "assets/coins/face-12.webp", "", "assets/coins/face-13.webp", "", "assets/coins/face-14.webp", "assets/coins/face-15.webp", "", "assets/coins/face-16.webp", "assets/coins/face-17.webp", "assets/coins/face-18.webp", "assets/coins/face-19.webp", "assets/coins/face-20.webp", "assets/coins/face-21.webp", "assets/coins/face-22.webp"];
