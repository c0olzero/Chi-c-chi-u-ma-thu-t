// Luật chơi. [[…]] được đổi thành hình lá bài. Soạn theo các trang Wikipedia tiếng Việt, ghi rõ chỗ trò chơi này chọn luật nào.
const THU_TU_TL = `<p>Độ mạnh giảm dần: [[2♥]] (heo) rồi A, K, Q, J, 10 … xuống 3. Cùng số thì so chất: ♥ cơ &gt; ♦ rô &gt; ♣ chuồn &gt; ♠ bích. Lớn nhất là [[2♥]], nhỏ nhất là [[3♠]].</p>`;
const DIEM_HANG = `<table><thead><tr><th>Số người</th><th>Nhất</th><th>Nhì</th><th>Ba</th><th>Bét</th></tr></thead><tbody>
<tr><td>4</td><td>+4</td><td>+2</td><td>−2</td><td>−4</td></tr><tr><td>3</td><td>+4</td><td>0</td><td></td><td>−4</td></tr><tr><td>2</td><td>+4</td><td></td><td></td><td>−4</td></tr></tbody></table>`;
const HEO = `<table><thead><tr><th>Bị chặt hoặc bị thối</th><th>Mất</th></tr></thead><tbody>
<tr><td>[[2♠]]</td><td>1 điểm</td></tr><tr><td>[[2♣]]</td><td>2 điểm</td></tr><tr><td>[[2♦]]</td><td>3 điểm</td></tr><tr><td>[[2♥]]</td><td>4 điểm</td></tr><tr><td>Mỗi bộ hàng</td><td>4 điểm</td></tr></tbody></table>`;

export const RULES = {
  tlmn: {
    wiki: 'https://vi.wikipedia.org/wiki/B%C3%A0i_Ti%E1%BA%BFn_l%C3%AAn',
    html: `
<p class="lead">2–4 người, mỗi người 13 lá. Ai đánh hết bài trước thì thắng.</p>
<h3>Thứ tự lá bài</h3>${THU_TU_TL}
<h3>Các bộ được đánh</h3>
<dl>
<dt>Lá lẻ, đôi, sám cô</dt><dd>Đôi và sám cô không cần cùng màu: [[5♣ 5♦]] thắng [[4♦ 4♥]].</dd>
<dt>Sảnh</dt><dd>Từ 3 lá liên tiếp trở lên, không cần đồng chất, không chứa heo: [[Q♥ K♦ A♠]] thắng [[10♣ J♦ Q♥]]. So bằng lá lớn nhất.</dd>
<dt>Hàng</dt><dd>Tứ quý [[9♠ 9♣ 9♦ 9♥]] và đôi thông, tức từ 3 đôi liên tiếp: [[6♠ 6♥ 7♣ 7♦ 8♠ 8♥]].</dd>
</dl>
<h3>Cách đi</h3>
<ul>
<li>Ván khởi đầu: ai có [[3♠]] đi trước và lượt đó phải có lá này. Không ai có thì tính lá nhỏ nhất trên tay mọi người. Các ván sau, người về nhất ván trước đi trước.</li>
<li>Đi ngược chiều kim đồng hồ. Người sau phải ra cùng kiểu, cùng số lá và lớn hơn, hoặc bỏ lượt.</li>
<li>Đã bỏ lượt thì không được đè nữa cho tới khi có vòng mới.</li>
<li>Không ai đè được thì người ra bài cuối mở vòng mới. Nếu người đó đã hết bài, người kế bên phải được đi (hưởng sái).</li>
</ul>
<h3>Chặt</h3>
<table><thead><tr><th>Hàng</th><th>Chặt được</th></tr></thead><tbody>
<tr><td>3 đôi thông</td><td>1 heo, 3 đôi thông nhỏ hơn</td></tr>
<tr><td>Tứ quý</td><td>1 heo, đôi heo, 3 đôi thông, tứ quý nhỏ hơn</td></tr>
<tr><td>4 đôi thông</td><td>1 heo, đôi heo, 3 đôi thông, tứ quý, 4 đôi thông nhỏ hơn</td></tr>
<tr><td>5 đôi thông</td><td>Như trên, thêm 3 heo và 4 đôi thông</td></tr></tbody></table>
<p>Chặt không cần vòng: có hàng chặt được là đánh luôn, kể cả khi chưa tới lượt hoặc đã bỏ lượt. Có thể đổi luật này khi tạo bàn. Nếu bị chặt chồng, người bị chặt sau cùng chịu toàn bộ. Người bị chặt mà vừa hết bài thì không ai bị phạt.</p>
<h3>Tới trắng</h3>
<p>Thắng ngay khi chia xong nếu có: tứ quý heo, sảnh rồng (3 tới A), 5 đôi thông, 6 đôi bất kì, cả 13 lá đồng màu đỏ hoặc đen, hoặc không có lá J, Q, K nào. Riêng ván khởi đầu thêm: tứ quý 3, 3 hoặc 4 đôi thông có [[3♠]], 3 sám cô liên tiếp, 3 tứ quý liên tiếp. Mỗi người thua mất 8 điểm.</p>
<h3>Tính điểm</h3>${DIEM_HANG}${HEO}
<p><b>Cóng:</b> có người về nhất mà bạn chưa đánh được lá nào thì bạn dừng chơi, mất thêm 4 điểm và mọi heo, hàng trên tay bị tính thối, trả cho người về nhất.</p>
<p><b>Thối:</b> người về bét còn heo hoặc hàng thì trả cho người về ngay trước mình.</p>`,
  },
  tlmb: {
    wiki: 'https://vi.wikipedia.org/wiki/B%C3%A0i_Ti%E1%BA%BFn_l%C3%AAn',
    html: `
<p class="lead">2–4 người, mỗi người 13 lá. Giống miền Nam ở chỗ đánh hết bài là thắng, nhưng phải đồng chất, đồng màu.</p>
<h3>Thứ tự lá bài</h3>${THU_TU_TL}
<h3>Đồng chất, đồng màu</h3>
<dl>
<dt>Lá lẻ</dt><dd>Phải đè bằng lá cùng chất lớn hơn: [[6♦]] thắng [[4♦]], nhưng [[6♥]] thì không.</dd>
<dt>Đôi</dt><dd>Hai lá cùng màu, đè bằng đôi cùng màu: [[9♦ 9♥]] thắng [[6♦ 6♥]]. Đôi [[9♠ 9♥]] không hợp lệ.</dd>
<dt>Sám cô</dt><dd>So theo lá lẻ màu. [[5♠ 5♦ 5♥]] lẻ bích, nên phải đè bằng sám cô lẻ bích như [[10♠ 10♦ 10♥]].</dd>
<dt>Sảnh</dt><dd>Từ 3 lá liên tiếp cùng chất, đè bằng sảnh cùng chất, cùng số lá: [[9♣ 10♣ J♣]] thắng [[5♣ 6♣ 7♣]].</dd>
</dl>
<h3>Chặt hai</h3>
<ul>
<li>Heo đè được mọi lá lẻ khác chất. Heo lớn hơn chặt được heo nhỏ hơn: [[2♦]] chặt [[2♣]]. Đôi heo đỏ chặt đôi heo đen.</li>
<li>Tứ quý chặt được 1 heo, đôi heo và tứ quý nhỏ hơn.</li>
<li>Luật chọn thêm: sảnh đồng chất từ 5 lá chặt được 1 heo, từ 6 lá chặt được đôi heo. Mặc định tắt.</li>
</ul>
<h3>Khác với miền Nam</h3>
<ul>
<li><b>Không được về bằng heo hoặc tứ quý.</b> Lượt cuối có heo hoặc là tứ quý thì bị xử thua chót.</li>
<li>Không có đôi thông, không tới trắng, không cóng.</li>
<li>Ai được chia đủ 4 heo thì chia lại.</li>
</ul>
<h3>Tính điểm</h3>${DIEM_HANG}${HEO}<p>Người còn lại cuối cùng mà còn heo thì bị thối, trả cho người về ngay trước mình.</p>`,
  },
  tala: {
    wiki: 'https://vi.wikipedia.org/wiki/Ph%E1%BB%8Fm',
    html: `
<p class="lead">2–4 người. Người đi đầu nhận 10 lá, những người khác 9 lá. Ghép bài thành phỏm để còn ít điểm nhất.</p>
<h3>Phỏm và điểm</h3>
<dl>
<dt>Phỏm ngang</dt><dd>3 hoặc 4 lá cùng số: [[4♠ 4♦ 4♥]].</dd>
<dt>Phỏm dọc</dt><dd>Từ 3 lá liên tiếp cùng chất: [[6♥ 7♥ 8♥ 9♥]]. A chỉ đứng trước 2.</dd>
<dt>Cạ</dt><dd>Hai lá chỉ thiếu một lá nữa là thành phỏm: [[7♣ 8♣]], [[7♣ 9♣]] hoặc [[J♦ J♥]].</dd>
<dt>Điểm rác</dt><dd>A = 1, các lá số theo số, J = 11, Q = 12, K = 13. Lá trong phỏm không tính điểm.</dd>
</dl>
<h3>Cách đi</h3>
<ul>
<li>Người có 10 lá đánh một lá. Người kế tiếp được <b>ăn</b> lá đó nếu ghép ngay thành phỏm, không thì <b>bốc</b> từ nọc, rồi đánh ra một lá. Bấm thẳng vào lá vừa đánh để ăn, bấm vào nọc để bốc.</li>
<li>Mỗi phỏm chỉ chứa một lá ăn. Không được đánh lá đã ăn hoặc lá đang giữ phỏm đó.</li>
<li>Ván kết thúc khi mỗi người đánh đủ 4 lá. Khi có người ăn, lá rác được chuyển để bù cho người bị ăn, nên thứ tự hạ bài thay đổi và có thể thêm vòng.</li>
</ul>
<h3>Hạ và gửi</h3>
<ul>
<li><b>Cây chốt hạ</b> là lá cuối cùng của vòng ba, đánh ra ngay trước khi người đầu tiên hạ phỏm. Mỗi vòng chỉ một người đánh cây chốt; có người ăn thì cây chốt chuyển sang người khác. Trò chơi nhắc bạn khi tới lá này.</li>
<li>Ở lượt đánh cuối, bạn phải <b>hạ phỏm</b> trước khi đánh. Trò chơi gợi ý cách hạ còn ít điểm nhất, tính cả những lá gửi được.</li>
<li>Nếu bài ghép được nhiều cách, bấm <b>Xoay phỏm</b> (phím X) để xem lần lượt từng cách, rồi hạ cách bạn chọn.</li>
<li>Hạ xong, bạn được <b>gửi</b> lá rác vào các phỏm đang có trên bàn. Người hạ sau có lợi vì gửi được nhiều hơn.</li>
<li>Không có phỏm nào là <b>móm</b>: xếp cuối và không được gửi.</li>
</ul>
<h3>Ù</h3>
<ul>
<li><b>Ù:</b> mọi lá đều vào phỏm, chỉ dư tối đa một lá để đánh; hoặc hạ và gửi xong thì hết sạch bài.</li>
<li><b>Ù khan:</b> vừa chia xong mà không có phỏm, cũng không có cạ nào thì thắng ngay.</li>
</ul>
<h3>Điểm ăn</h3>
<ul>
<li>Ăn lá đầu được 1 điểm, lá thứ hai 2 điểm, lá thứ ba 4 điểm. Người bị ăn mất đúng số điểm đó.</li>
<li>Ăn <b>cây chốt</b> luôn được 4 điểm, dù là lá ăn thứ mấy.</li>
<li>Điểm ăn tính ngay khi ăn và giữ nguyên dù cuối ván ai thắng.</li>
</ul>
<h3>Tính điểm</h3>
<p>Nhì trả 1, ba trả 2, bét trả 3, móm trả 4 điểm cho người về nhất. Bằng điểm thì ai hạ trước xếp trên. Có người ù thì mỗi người trả 5 điểm. Nếu bạn cho người kế tiếp ăn đủ 3 lá rồi họ ù, bạn <b>đền</b> thay cho cả làng. Bàn 4 người thì đền 15 điểm, cộng điểm ăn 1 + 2 + 4 là mất 22 điểm.</p>
<p>Ăn bài làm người <b>đã hạ phỏm</b> được đi thêm một lượt, rồi người đó ù, thì người vừa ăn cũng phải <b>đền</b> cả làng.</p>`,
  },
  tan: {
    wiki: 'https://vi.wikipedia.org/wiki/B%C3%A0i_t%E1%BA%A5n',
    html: `
<p class="lead">2–4 người, mỗi người 8 lá. Đánh hết bài trước thì thắng, ai còn ôm bài sau cùng là thua.</p>
<h3>Thứ tự và chất chủ</h3>
<p>A lớn nhất, rồi K, Q, J, 10 … 2 nhỏ nhất. Sau khi chia, một lá được lật ngửa dưới nọc: chất của nó là <b>chất chủ</b>. Lá chủ đỡ được mọi lá khác chất.</p>
<h3>Tấn và đỡ</h3>
<ul>
<li>Người tấn ra một lá bất kỳ cho người kế bên phải. Người này đỡ bằng lá cùng chất lớn hơn hoặc bằng lá chủ. Gặp lá chủ thì phải đỡ bằng chủ lớn hơn.</li>
<li>Đỡ xong, người tấn rồi lần lượt những người còn lại được <b>tấn thêm</b> lá cùng số với bất kỳ lá nào đang nằm trên bàn. Không được tấn quá số lá người đỡ đang cầm.</li>
<li>Không đỡ được hoặc không muốn đỡ thì <b>ôm</b> hết bài trên bàn và mất lượt tấn; lượt chuyển cho người kế tiếp.</li>
<li>Đỡ hết thì bài trên bàn bị bỏ, và người vừa đỡ được quyền tấn.</li>
<li>Tấn bằng Át chủ thì không thể đỡ. K chủ cũng vậy khi Át chủ đang là lá lật ngửa dưới nọc.</li>
</ul>
<h3>Bốc bài</h3>
<p>Hết mỗi lượt, mọi người bốc cho đủ 8 lá theo thứ tự: người tấn, người đỡ, rồi những người còn lại. Lá chủ lật ngửa được bốc sau cùng. Hết nọc thì đánh tiếp tới khi chỉ còn một người cầm bài.</p>
<h3>Luật chọn thêm</h3>
<dl>
<dt>Đổi 2 chủ</dt><dd>Trước khi đánh, ai có 2 chủ được đổi lấy lá chủ lật ngửa, nhưng mất lượt đi trước.</dd>
<dt>Cúng chủ</dt><dd>Người thua chót ván trước đưa lá chủ lớn nhất cho người về nhất rồi bốc bù một lá.</dd>
</dl>
<p>Được chia cả 8 lá chủ thì thắng trắng, mỗi người thua mất 8 điểm.</p>
<h3>Tính điểm</h3>${DIEM_HANG}`,
  },
  bacay: {
    wiki: 'https://vi.wikipedia.org/wiki/B%C3%A0i_c%C3%A0o',
    html: `
<p class="lead">2–8 người, mỗi người 3 lá. Cộng điểm ba lá, ai cao hơn thì thắng.</p>
<h3>Ba cây (36 lá)</h3>
<ul>
<li>Chỉ dùng các lá từ A tới 9. Cộng ba lá rồi lấy hàng đơn vị: [[3♠ 7♣ A♥]] là 11, tính 1 điểm.</li>
<li>Tổng tròn 10 hoặc 20 là <b>10 điểm, cao nhất</b>.</li>
<li>Bằng điểm thì so lá lớn nhất theo chất: ♦ rô &gt; ♥ cơ &gt; ♣ chuồn &gt; ♠ bích, rồi tới số.</li>
<li>[[A♦]] là <b>át cụ</b>, lớn hơn mọi lá. Các lá A khác vẫn nhỏ nhất trong chất của mình. Vì vậy [[A♦ 3♣ 6♥]] thắng [[2♠ 2♣ 6♦]].</li>
</ul>
<h3>Bài cào (52 lá)</h3>
<ul>
<li>J, Q, K tính 10 điểm. Lấy hàng đơn vị của tổng, 9 nút là cao nhất, tròn chục là bù, thấp nhất.</li>
<li>Ba lá đều là J, Q, K là <b>ba tiên</b>, thắng mọi bài khác. Không so chất, bằng nút là hòa.</li>
</ul>
<h3>Cách tính</h3>
<dl>
<dt>Nhất ăn tất</dt><dd>Mỗi người góp 2 điểm, người cao nhất ăn hết. Hòa thì chia đều.</dd>
<dt>Cầm chương</dt><dd>Một người làm cái, những người khác đặt 1–5 điểm rồi so riêng với cái. Mỗi ván đổi cái một lần.</dd>
</dl>
<h3>Nặn bài</h3>
<p>Chạm từng lá để lật xem. Bấm <b>Mở bài</b> khi đã sẵn sàng; mọi người cùng mở xong thì tính điểm.</p>`,
  },
  xapxam: {
    wiki: 'https://vi.wikipedia.org/wiki/M%E1%BA%ADu_binh',
    html: `
<p class="lead">Còn gọi là Mậu binh. 2–4 người, mỗi người 13 lá, xếp thành ba chi rồi so từng chi với từng người.</p>
<h3>Xếp chi</h3>
<ul>
<li><b>Chi đầu</b> (5 lá, hàng dưới cùng) phải mạnh nhất, rồi tới <b>chi giữa</b> (5 lá), yếu nhất là <b>chi cuối</b> (3 lá, hàng trên cùng).</li>
<li>Xếp sai thứ tự là <b>binh lủng</b>: thua 6 điểm với mỗi người không lủng.</li>
<li>Không so chất. Hai chi giống hệt nhau về số thì hòa.</li>
</ul>
<h3>Thứ tự từ mạnh tới yếu</h3>
<table><tbody>
<tr><td>Thùng phá sảnh</td><td>[[5♦ 6♦ 7♦ 8♦ 9♦]]</td></tr>
<tr><td>Tứ quý</td><td>[[8♠ 8♣ 8♦ 8♥ K♣]]</td></tr>
<tr><td>Cù lũ</td><td>[[K♠ K♦ K♥ 9♣ 9♦]]</td></tr>
<tr><td>Thùng</td><td>[[2♣ 6♣ 9♣ J♣ K♣]]</td></tr>
<tr><td>Sảnh</td><td>[[10♠ J♦ Q♥ K♣ A♠]]</td></tr>
<tr><td>Sám chi</td><td>[[7♠ 7♦ 7♥ 3♣ J♠]]</td></tr>
<tr><td>Thú (hai đôi)</td><td>[[Q♠ Q♥ 4♣ 4♦ 9♠]]</td></tr>
<tr><td>Đôi</td><td>[[10♣ 10♥ 3♠ 6♦ A♣]]</td></tr>
<tr><td>Mậu thầu</td><td>[[2♠ 5♦ 9♥ J♣ A♦]]</td></tr></tbody></table>
<p>A đứng được cả hai đầu: [[A♠ 2♦ 3♥ 4♣ 5♠]] là sảnh nhỏ nhất, 10-J-Q-K-A là sảnh lớn nhất. Chi cuối chỉ có mậu thầu, đôi và sám chi.</p>
<h3>Tính điểm</h3>
<table><thead><tr><th>Thắng chi bằng</th><th>Điểm</th></tr></thead><tbody>
<tr><td>Bài thường</td><td>1</td></tr><tr><td>Cù lũ ở chi giữa</td><td>2</td></tr><tr><td>Sám chi ở chi cuối</td><td>3</td></tr>
<tr><td>Tứ quý ở chi đầu / chi giữa</td><td>4 / 8</td></tr><tr><td>Thùng phá sảnh ở chi đầu / chi giữa</td><td>5 / 10</td></tr></tbody></table>
<p><b>Sập 3 chi:</b> thua cả ba chi với một người thì nhân đôi. <b>Bắt sập làng:</b> thắng ba chi với tất cả mọi người (từ 3 người chơi) thì nhân đôi lần nữa.</p>
<h3>Tới trắng</h3>
<p>Thắng ngay mà không cần so chi. Trò chơi tự nhận ra, bạn chỉ cần bấm Xong.</p>
<table><thead><tr><th>Bộ</th><th>Mỗi người trả</th></tr></thead><tbody>
<tr><td>Sảnh rồng: đủ 2 tới A</td><td>12</td></tr><tr><td>13 lá cùng đỏ hoặc cùng đen</td><td>10</td></tr><tr><td>12 lá cùng màu</td><td>8</td></tr>
<tr><td>Lục phé bôn: 6 đôi, hoặc 5 đôi 1 sám</td><td>6</td></tr><tr><td>3 thùng, hoặc 3 sảnh</td><td>6</td></tr></tbody></table>`,
  },
};

export const GENERAL = `
<p class="lead">Chọn một trò ở trên để xem luật. Dưới đây là cách dùng bàn chơi.</p>
<h3>Đánh bài</h3>
<ul>
<li>Chạm vào lá để chọn, chạm lần nữa để bỏ chọn. Kéo một lá sang ngang để sắp xếp lại bài trên tay.</li>
<li>Kéo lá bài ra giữa bàn để đánh. Ở Tiến lên, chọn nhiều lá rồi kéo một lá trong đó thì cả bộ đi theo. Ở Ba cây, kéo ra giữa là mở bài.</li>
<li>Tá lả: kéo lá vừa đánh trên bàn về tay để ăn. Cây ăn có khung vàng; rê chuột (hoặc chạm) vào nó để xem các phỏm ghép được.</li>
<li>Tấn: bấm vào chồng bài bỏ trên bàn, hoặc nút <b>Bài đã bỏ</b>, để xem những lá đã ra khỏi ván.</li>
<li>Nút <b>Xếp bài</b> đổi qua lại giữa các kiểu sắp xếp. Nút <b>Gợi ý</b> chọn giúp một nước đi.</li>
</ul>
<h3>Che bài</h3>
<ul>
<li>Bật <b>Che bài</b> để úp toàn bộ bài trên tay khi có người ngồi cạnh.</li>
<li>Nhấn giữ nút <b>Giữ để xem</b> hoặc phím cách để lật bài lên; thả ra là úp lại ngay.</li>
<li>Khi đang che, bạn vẫn chọn và đánh bài được. Giữ phím cách bằng tay này, bấm chuột bằng tay kia.</li>
</ul>
<h3>Ngồi vào bàn</h3>
<ul>
<li>Bấm nút hình người ở góc trên, phím <kbd>V</kbd>, hoặc chọn <b>Góc nhìn</b> trong Tuỳ chọn để ngồi vào bàn và thấy mọi người. Bấm lần nữa để nhìn từ trên xuống.</li>
<li>Kéo màn hình sang trái hoặc phải để ngoảnh nhìn hai bên; thả ra là nhìn thẳng lại.</li>
<li>Giữ nút khuôn mặt của bạn rồi kéo tới một cảm xúc và thả. Cũng có thể bấm để mở vòng, rồi bấm vào cảm xúc.</li>
<li>Nhân vật tự tỏ cảm xúc theo ván bài: bị chặt heo thì sốc, thua thì giận. Đổi ngoại hình ở Tuỳ chọn, mục <b>Nhân vật</b>.</li>
</ul>
<h3>Phím tắt</h3>
<table><tbody>
<tr><td><kbd>V</kbd></td><td>Ngồi vào bàn hoặc nhìn từ trên</td></tr>
<tr><td><kbd>Phím cách</kbd> (giữ)</td><td>Xem bài khi đang che</td></tr>
<tr><td><kbd>C</kbd></td><td>Bật hoặc tắt che bài</td></tr>
<tr><td><kbd>Enter</kbd></td><td>Đánh, đỡ, tấn, xong</td></tr>
<tr><td><kbd>X</kbd></td><td>Bỏ lượt, thôi, ôm bài</td></tr>
<tr><td><kbd>R</kbd></td><td>Xem bài đã bỏ (Tấn)</td></tr>
<tr><td><kbd>E</kbd> / <kbd>B</kbd> / <kbd>G</kbd></td><td>Ăn / bốc / gửi (Tá lả)</td></tr></tbody></table>
<h3>Chơi mạng</h3>
<ul>
<li>Một máy chạy chương trình, những máy khác cùng mạng mở địa chỉ hiện trong mục Chơi mạng. Không cần đăng ký.</li>
<li>Mất kết nối thì máy đánh thay; vào lại trong 90 giây là lấy lại chỗ ngồi.</li>
</ul>
<p>Điểm chỉ để tính hơn thua trong bàn, không có giá trị quy đổi.</p>`;
