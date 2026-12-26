export function Brand() {
  return (
    <span className="brand">
      <img width="40" height="40" src="/favicon.svg" alt="" />
      打卡 <span lang="en">CheckDaily</span>
    </span>
  )
}

export function Avatar({ email }: { email?: string }) {
  return <span className="avatar" aria-hidden="true">{email?.slice(0, 1).toUpperCase() || '我'}</span>
}
