const moods = {
  기쁨: /웃음이 나|웃었다|웃음이 났|행복|기뻐|기뻤|반가|벅차|입꼬리가 올라|박수|뭉클|고맙(?!기는커녕)|합격|태어났|기록을 캡처|좋았다|뿌듯|신나|ㅎㅎ|ㅋㅋ|기분[이가]?\s*(?!안\s*)좋(?!지|게|아[지질져])/g,
  슬픔: /슬[프펐]|울었다|서글|쓸쓸|마음이 허|마음이 텅|떠난 사람|눈물|돌려줬|울었|허전|우울|기분[이가]?\s*(?:좋지가?\s*않|안\s*좋)/g,
  분노: /분노|화가|짜증|부글|울컥|화를|큰 소리가|질렸다|부러뜨렸|따지려|세게 내려놨|열받|화나/g,
  불안: /불안|겁이|걱정|두렵|무섭|떨리|떨렸|어쩌나|자꾸 확인|수술 날짜|손톱.*뜯|어디로 가야|까 봐/g,
  상처: /상처|자존심|무시|따돌|베인 듯|찔린다|모욕|나만 안 불|안줏거리|내 편|내 몫|네 몫|고맙기는커녕|섭섭|서운|서럽|갈등/g,
  당황: /당황|멈칫|황당|더듬|어색|얼떨|어쩔 줄|어디에 둬야|어디부터 손댈|아무 말도 못|말이 하나도 안|카드$|착각/g,
}
export function extractEmotion(clauses) {
  let best = 0,
    emotion = '중립'
  for (const [key, re] of Object.entries(moods)) {
    let score = 0
    clauses.forEach(({ text, request, event, quoted }, i) => {
      if (
        !quoted &&
        (!request ||
          event ||
          /었다|았다|놨다|떠올|어색|울컥|어디|입꼬리/.test(text)) &&
        !/것도 아니|건 아니|하지는 않았|난 줄 알|걱정은.*사라/.test(text)
      )
        score += (text.match(re)?.length || 0) * (1 + i / clauses.length)
    })
    if (score > best) {
      best = score
      emotion = key
    }
  }
  return emotion
}
