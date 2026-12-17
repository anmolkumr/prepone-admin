// Plain-language names for the codes the insights API returns. No JSX, so exports and tests can use them too.
export const CREDIT_LABELS = {
  signup_bonus: 'Signup bonus',
  iap_topup_purchase: 'Credit top-ups bought',
  subscription_allowance_refresh: 'Monthly subscription credits',
  admin_grant: 'Granted by an admin',
  refund: 'Refunds',
  evaluation_spend_subscription: 'Evaluations paid with subscription credits',
  evaluation_spend_topup: 'Evaluations paid with top-up credits',
  evaluation_spend_unlimited: 'Evaluations on unlimited plans',
  rewarded_ad: 'Rewarded ads watched',
  referral_reward: 'Referral rewards',
};
export const METHOD_LABELS = { register: 'Entered a code at signup', google_login: 'Entered a code at Google sign-in', in_app_redeem: 'Entered a code in the app' };

export const LENS_LABELS = {
  keyMayBeWrong: 'Answer key may be wrong',
  difficultyOff: 'Difficulty looks off',
  oftenSkipped: 'Often skipped',
  slowToAnswer: 'Slow to answer',
};
