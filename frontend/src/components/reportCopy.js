export const HIDDEN_REASON = '신고한 추천 문구를 숨겼어요.'
export const REPORT_DONE = '신고를 접수했어요. 추천 필터 개선에 참고할게요.'

// Only an 'inappropriate' report carries the recommendation sentence.
export function reportPrivacyNote(category) {
  return category === 'inappropriate'
    ? '일기 원문은 보내지 않아요. 선택한 사유, 영화 정보, 추천 출처, 앱 환경과 함께 보내는 추천 문구에는 일기와 관련된 표현이 있을 수 있어요.'
    : '일기 원문과 추천 문구는 보내지 않아요. 선택한 사유, 영화 정보, 추천 출처, 앱 환경이 전달돼요.'
}

export function reportErrorMessage(code) {
  return code === 'rate_limit'
    ? '잠시 뒤 다시 시도해 주세요.'
    : '지금은 신고를 보내지 못했어요. 잠시 뒤 다시 시도하거나 jigwan.joe@gmail.com으로 알려 주세요.'
}
