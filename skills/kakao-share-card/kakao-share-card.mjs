// 결과 카드 그림을 카카오톡으로 보낼 때 그림 + 문구 + 버튼을 한 메시지로 보낸다.
// 기기 공유로 파일을 넘기면 카카오톡이 글자를 버리는 일이 있어, 그림을 카카오 서버에 먼저 올린다.

/** 카카오 피드는 세로가 3:4 보다 길면 잘린다. 남길 영역(top~bottom)을 넘지 않게 자를 상자를 구한다 */
export function cropBox({ width, height, top = 0, bottom = height, maxRatio = 4 / 3 }) {
  const b = Math.min(height, Math.max(1, bottom));
  let t = Math.min(Math.max(0, top), b - 1);
  const max = Math.floor(width * maxRatio);
  if (b - t > max) t = b - max;
  return { x: 0, y: t, width, height: b - t };
}
/** 카카오 JS SDK 2.x 가 초기화된 뒤에 쓴다 */
export function createKakaoShareCard({ Kakao, waitMs = 2500, createCanvas = () => document.createElement("canvas") }) {
  let upload = Promise.resolve(null);
  const ready = () => Boolean(Kakao?.isInitialized?.() && Kakao.Share);
  return {
    /** 공유 창을 여는 순간 부른다. 버튼을 누를 때 올리기 시작하면 팝업이 막힐 수 있다 */
    prepare(canvas, area = {}) {
      if (!ready() || !Kakao.Share.uploadImage) return (upload = Promise.resolve(null));
      upload = new Promise((resolve) => {
        const c = cropBox({ width: canvas.width, height: canvas.height, ...area });
        const out = createCanvas();
        out.width = c.width; out.height = c.height;
        out.getContext("2d").drawImage(canvas, c.x, c.y, c.width, c.height, 0, 0, c.width, c.height);
        out.toBlob((blob) => {
          if (!blob) return resolve(null);
          Kakao.Share.uploadImage({ file: [new File([blob], "card.png", { type: "image/png" })] })
            .then((r) => { const o = r?.infos?.original; resolve(o?.url ? { url: o.url, width: o.width || c.width, height: o.height || c.height } : null); })
            .catch(() => resolve(null));
        }, "image/png");
      }).catch(() => null);
      return upload;
    },
    /** 보냈으면 true, 카카오를 쓸 수 없으면 false(주소 복사 등으로 대신) */
    async send({ title, description, url, button = "자세히 보기", fallbackImage }) {
      if (!ready()) return false;
      let timer;
      const img = await Promise.race([upload, new Promise((r) => { timer = setTimeout(() => r(null), waitMs); })]);
      clearTimeout(timer);
      const pic = img ?? fallbackImage;
      if (!pic?.url) return false;
      const link = { mobileWebUrl: url, webUrl: url };
      Kakao.Share.sendDefault({
        objectType: "feed",
        content: { title, description, imageUrl: pic.url, imageWidth: pic.width, imageHeight: pic.height, link },
        buttons: [{ title: button, link }],
        installTalk: true,
      });
      return true;
    },
  };
}
