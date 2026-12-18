// Luật chơi. [[…]] được đổi thành hình lá bài. Soạn theo các trang Wikipedia tiếng Việt, ghi rõ chỗ trò chơi này chọn luật nào.
const THU_TU_TL = `<p>Độ mạnh giảm dần: [[2♥]] (heo) rồi A, K, Q, J, 10 … xuống 3. Cùng số thì so chất: ♥ cơ &gt; ♦ rô &gt; ♣ chuồn &gt; ♠ bích. Lớn nhất là [[2♥]], nhỏ nhất là [[3♠]].</p>`;
const DIEM_HANG = `<table><thead><tr><th>Số người</th><th>Nhất</th><th>Nhì</th><th>Ba</th><th>Bét</th></tr></thead><tbody>
<tr><td>4</td><td>+4</td><td>+2</td><td>−2</td><td>−4</td></tr><tr><td>3</td><td>+4</td><td>0</td><td></td><td>−4</td></tr><tr><td>2</td><td>+4</td><td></td><td></td><td>−4</td></tr></tbody></table>`;
const HEO = `<table><thead><tr><th>Bị chặt hoặc bị thối</th><th>Mất</th></tr></thead><tbody>
<tr><td>[[2♠]]</td><td>1 điểm</td></tr><tr><td>[[2♣]]</td><td>2 điểm</td></tr><tr><td>[[2♦]]</td><td>3 điểm</td></tr><tr><td>[[2♥]]</td><td>4 điểm</td></tr><tr><td>Mỗi bộ hàng</td><td>4 điểm</td></tr></tbody></table>`;

export const RULES = {
  cangua: {
    html: `
<p class="lead">2–4 người, mỗi người một màu. Đổ xúc xắc, đưa hết ngựa chạy trọn một vòng rồi lên chuồng. Lên chuồng và đá ngựa người khác đều có điểm.</p>
<h3>Đổ xúc xắc</h3>
<ul>
<li>Kéo cái cốc bên phải vào giữa bàn rồi thả, hoặc bấm “Đổ xúc xắc”.</li>
<li>Thường chơi <b>hai xúc xắc</b>. Có thể đổi thành một con khi tạo bàn.</li>
<li><b>Đổ thêm:</b> chơi hai con thì phải đổ được <b>hai mặt 6</b>; chơi một con thì đổ được 6.</li>
</ul>
<h3>Ra quân</h3>
<ul>
<li>Mỗi mặt <b>6</b> đưa được một con ngựa ra ô xuất quân, là ô tròn có mũi tên cạnh chuồng.</li>
<li>Ô xuất quân nằm ngoài đường đua và của riêng bạn: ra quân không đá được ai, và đứng ở đó cũng không ai đá được. Ô này chỉ chứa một con.</li>
</ul>
<h3>Cách đi</h3>
<ul>
<li>Ngựa ra khỏi chuồng thì chạy về bên phải. Bấm con ngựa muốn đi, rồi bấm ô muốn tới.</li>
<li><b>Chia nước:</b> đổ được 3 và 4 thì một con đi cả 7 ô, hoặc một con đi 3, con khác đi 4. Còn đi được thì phải đi. Chỉ có một cách đi thì trò chơi tự đi giúp.</li>
<li><b>Cản:</b> không được nhảy qua ngựa khác, kể cả ngựa của mình.</li>
<li><b>Đá:</b> dừng đúng ô có ngựa đối thủ thì đá con đó về chuồng. Không được dừng ở ô có ngựa của mình.</li>
</ul>
<h3>Luật thêm</h3>
<p>Hai luật này bật sẵn, có thể tắt khi tạo bàn.</p>
<ul>
<li><b>Nhọt bay:</b> ngựa đứng ở đâu trên đường cũng vậy, đổ được <b>1</b> thì bay thẳng tới cửa chuồng gần nhất phía trước, của ai cũng được. Dọc đường phải trống hết. Đối thủ đứng đúng cửa chuồng sắp tới thì bị đá về chuồng.</li>
<li><b>Đá hậu:</b> đối thủ đứng sau ngựa của bạn đúng bằng số đổ được, ở giữa không có con nào, thì đá được con đó về chuồng. Ngựa của bạn nhảy lùi về ô đó. Tính cả tổng hai xúc xắc. Hiếm mà may nhất: ngựa vừa ra quân, đá hậu trúng con đứng ngay sau lưng thì lùi về cửa chuồng mình hoặc gần đó, khỏi phải chạy cả vòng.</li>
</ul>
<h3>Lên chuồng</h3>
<ul>
<li>Đi hết vòng, ngựa phải dừng đúng <b>cửa chuồng</b>, là ô viền màu trước dãy số của bạn. Đổ dư thì con đó đứng yên. Đứng ở cửa chuồng vẫn có thể bị đá.</li>
<li>Từ cửa chuồng, đổ được mấy thì lên đúng bậc đó. Đang ở bậc thấp, đổ số lớn hơn thì lên tiếp. Không nhảy qua được ngựa đứng ở bậc dưới.</li>
<li>Trên các bậc chuồng không ai đá được.</li>
</ul>
<h3>Hết ván</h3>
<p>Ngựa phải xếp kín các bậc cao nhất: 4 con thì ở bậc 6, 5, 4, 3; 3 con thì 6, 5, 4; 2 con thì 6, 5. Có người xếp kín là hết ván.</p>
<h3>Tính điểm</h3>
<ul>
<li>Mỗi con ngựa lên chuồng: <b>+5</b>.</li>
<li>Đá một con ngựa: <b>+1</b>. Bị đá một con: <b>−1</b>.</li>
<li>Hết ván, ai nhiều điểm nhất thì đứng nhất. Bằng điểm thì người về đích trước đứng trên.</li>
</ul>
<h3>Ván dài hay ngắn</h3>
<p>Bốn người, mỗi người 2 ngựa, hai xúc xắc thì chừng 6 đến 10 phút, chơi 4 ngựa thì chừng 15 phút. Tắt nhọt bay và đá hậu thì ván 4 ngựa dài hơn gấp đôi.</p>
<p>Luật cá ngựa mỗi nơi một khác.</p>`,
  },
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
<li>Ăn <b>cây chốt</b>, hoặc bất kỳ lá nào đánh sau cây chốt, luôn được 4 điểm, dù là lá ăn thứ mấy.</li>
<li>Điểm ăn tính ngay khi ăn và giữ nguyên dù cuối ván ai thắng.</li>
</ul>
<h3>Tính điểm</h3>
<p>Nhì trả 1, ba trả 2, bét trả 3, móm trả 4 điểm cho người về nhất. Bằng điểm thì ai hạ trước xếp trên. Có người ù thì mỗi người trả 5 điểm. Nếu bạn cho người kế tiếp ăn đủ 3 lá rồi họ ù, bạn <b>đền</b> thay cho cả làng. Bàn 4 người thì đền 15 điểm, cộng điểm ăn 1 + 2 + 4 là mất 22 điểm.</p>
<p>Cho ăn cây chốt hoặc lá đánh sau cây chốt, rồi có người khác ù, thì người cho ăn cũng phải <b>đền</b> cả làng. Nhiều người cùng cho ăn thì người cho ăn sau cùng đền.</p>
<p>Riêng khi ăn bài làm người <b>đã hạ phỏm</b> được đi thêm một lượt, rồi người đó ù, thì người vừa ăn phải <b>đền</b> cả làng.</p>`,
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
  xidach: {
    wiki: 'https://vi.wikipedia.org/wiki/X%C3%AC_d%C3%A1ch',
    html: `
<p class="lead">Còn gọi là Xì lát. 2–8 người, mỗi người 2 lá rồi bốc thêm, sao cho gần 21 điểm nhất mà không vượt quá. Chơi <b>ngửa bài</b>: ai cũng thấy bài của nhau. Riêng nhà cái chỉ lộ một cây cho tới khi cả làng đánh xong.</p>
<h3>Cầm cái xoay vòng</h3>
<ul>
<li>Không ai làm nhà cái mãi: mỗi người cầm cái <b>5 ván</b>, rồi chuyển cho người kế tiếp. Trước mặt nhà cái có tấm bảng NHÀ CÁI. Người cầm cái đầu tiên được chọn ngẫu nhiên.</li>
<li>Những người còn lại là nhà con. Mỗi nhà con đặt 2, 4, 6, 8 hoặc 10 điểm trước khi chia, rồi so bài riêng với nhà cái.</li>
</ul>
<h3>Tính điểm</h3>
<ul>
<li>Lá 2 tới 10 tính theo số; J, Q, K tính 10. A tính 1, 10 hoặc 11, trò chơi tự chọn cách lợi nhất.</li>
<li><b>Quắc:</b> quá 21 điểm, thấp hơn mọi bài khác.</li>
</ul>
<h3>Bài đặc biệt</h3>
<dl>
<dt>Xì bàn</dt><dd>Hai lá đầu là [[A♠ A♥]]. Lớn nhất.</dd>
<dt>Xì dách</dt><dd>Hai lá đầu là A với 10, J, Q hoặc K: [[A♠ K♥]].</dd>
<dt>Ngũ linh</dt><dd>Năm lá mà không quá 21 điểm: [[2♠ 3♦ A♣ 4♥ 6♠]]. Hơn mọi bài thường. Hai người cùng ngũ linh thì ai ít điểm hơn thắng.</dd>
</dl>
<h3>Cách đi</h3>
<ul>
<li>Nhà cái nhận một cây ngửa và một cây úp. Tắt luật <b>Nhà cái chia 1 cây úp 1 cây ngửa</b> thì nhà cái chỉ nhận một cây ngửa, cây còn lại chia sau.</li>
<li>Nhà con có xì dách thì khỏi bốc, chờ nhà cái lật bài. Có xì bàn thì được chọn <b>ăn 2 lần</b> hoặc <b>tách bài</b>.</li>
<li>Nhà con lần lượt <b>bốc</b> thêm hoặc <b>dằn</b>, bao nhiêu điểm cũng dằn được. Quắc hoặc đủ năm lá là hết lượt.</li>
<li>Cả làng đánh xong, nhà cái lật (hoặc nhận) cây thứ hai. Nhà cái có xì bàn hoặc xì dách thì so bài với cả làng và hết ván. Không có thì nhà con nào có được ăn ngay.</li>
<li>Nhà cái đi sau cùng. Chưa đủ <b>16 điểm</b> thì phải bốc, đủ rồi thì bốc tiếp hoặc dằn. Nhà cái dằn, quắc hoặc đủ năm lá là so bài với cả làng cùng một lúc.</li>
</ul>
<h3>Tách bài và gấp đôi</h3>
<p>Chỉ dành cho nhà con, nhà cái không được dùng.</p>
<ul>
<li><b>Tách bài:</b> hai lá đầu giống nhau, hoặc hai lá cùng 10 điểm (10, J, Q, K lẫn nhau cũng được) thì tách được thành hai tay. Mỗi tay được chia thêm một lá, cược bằng số đã đặt và đánh lần lượt. Mỗi ván chỉ tách một lần. Sau khi tách, A với lá 10 tính là 21 điểm thường.</li>
<li><b>Tách xì bàn:</b> mỗi lá A thành một tay, gặp lá 10 vẫn là xì dách ăn 1,5 lần, gặp A vẫn là xì bàn ăn 2 lần. Lời hơn nếu bài đẹp, nhưng mất phần ăn 2 lần đang có.</li>
<li><b>Gấp đôi:</b> hai lá đầu được 8, 9, 10 hoặc 11 điểm, hoặc là A với 7, 8, 9 ([[A♠ 7♦]]) thì được gấp đôi cược. Bạn chỉ nhận thêm đúng một lá rồi hết lượt. Tay bài đã tách cũng được gấp đôi.</li>
</ul>
<h3>Ăn thua</h3>
<p><b>Xì dách ăn 1,5 lần, xì bàn ăn 2 lần</b> số điểm đã đặt. Nhà cái có thì cả làng cũng trả như vậy, trừ người hòa hoặc có bài lớn hơn. <b>Thắng bằng ngũ linh ăn gấp 5</b>, nhà cái cũng vậy.</p>
<p>Hơn nhà cái thì được số điểm đã đặt, kém thì mất, bằng nhau là hòa. Nhà con và nhà cái cùng quắc cũng hòa.</p>`,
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
<li>Tiến lên và Tấn, khi chơi đơn: bấm vào chồng bài úp trên bàn, hoặc nút <b>Bài đã đánh</b> / <b>Bài đã bỏ</b>, để xem những lá đã ra. Chơi mạng thì không xem lại được.</li>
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
<tr><td><kbd>R</kbd></td><td>Xem bài đã đánh, đã bỏ (Tiến lên, Tấn; chỉ khi chơi đơn)</td></tr>
<tr><td><kbd>E</kbd> / <kbd>B</kbd> / <kbd>G</kbd></td><td>Ăn / bốc / gửi (Tá lả)</td></tr></tbody></table>
<h3>Chơi mạng</h3>
<ul>
<li>Một máy chạy chương trình, những máy khác cùng mạng mở địa chỉ hiện trong mục Chơi mạng. Không cần đăng ký.</li>
<li>Mất kết nối thì máy đánh thay; vào lại trong 90 giây là lấy lại chỗ ngồi.</li>
</ul>
<p>Điểm chỉ để tính hơn thua trong bàn, không có giá trị quy đổi.</p>`;
