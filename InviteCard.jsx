import React, { useState } from 'react'
import { Users, Copy, Check, Send, Clock, Gift } from 'lucide-react'

// Display-only. The real amounts are enforced server-side in complete_referral().
export const INVITER_REWARD = 5
export const INVITEE_REWARD = 2

async function copyText(text){
  try{ if(navigator.clipboard?.writeText){ await navigator.clipboard.writeText(text); return true } }catch(e){}
  try{
    const a=document.createElement('textarea')
    a.value=text; a.setAttribute('readonly','')
    a.style.cssText='position:fixed;top:0;left:0;opacity:0'
    document.body.appendChild(a); a.select(); a.setSelectionRange(0,text.length)
    const ok=document.execCommand('copy'); document.body.removeChild(a); return ok
  }catch(e){ return false }
}

const fmt=(iso)=>{ try{ return new Date(iso).toLocaleDateString(undefined,{day:'2-digit',month:'short'}) }catch(e){ return '' } }

/**
 * Invite Friends card. All numbers come from the server (`srv` = lumex-api state).
 * `link` is built from the server-issued referral_code; nothing here can change a balance.
 */
export default function InviteCard({ srv, loading, link, notify }){
  const [copied,setCopied]=useState(false)
  const ready=!!(srv && link)
  const total=srv?.total||0, completed=srv?.completed||0
  const pct=total>0?Math.round(completed/total*100):0
  const friends=Array.isArray(srv?.friends)?srv.friends:[]

  const copy=async()=>{
    if(!ready){notify('Open Lumex inside Telegram to get your link');return}
    const ok=await copyText(link)
    if(ok){setCopied(true);window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.('success');notify('Referral link copied');setTimeout(()=>setCopied(false),2000)}
    else notify('Could not copy — press and hold the link')
  }
  const share=()=>{
    if(!ready){notify('Open Lumex inside Telegram to get your link');return}
    const url='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(`Join me in LUMEX — Collect the Light. Build Your Universe. Get +${INVITEE_REWARD} LMX after your first Core tap.`)
    const tg=window.Telegram?.WebApp
    tg?.openTelegramLink?tg.openTelegramLink(url):window.open(url,'_blank')
  }

  return <div className="rf-card">
    <div className="rf-glow"/>
    <div className="rf-head">
      <div className="rf-icon"><Users size={22}/></div>
      <div><div className="rf-kicker">ALLIANCE PROTOCOL</div><h2 className="rf-title">Invite Friends</h2></div>
    </div>
    <p className="rf-lead">Earn <b>+{INVITER_REWARD} LMX</b> for every friend who joins and makes their first Core tap. They get <b>+{INVITEE_REWARD} LMX</b> too.</p>

    <div className="rf-stats">
      <div><b>{loading&&!srv?'…':total}</b><small>INVITED</small></div>
      <div><b>{loading&&!srv?'…':completed}</b><small>COMPLETED</small></div>
      <div className="rf-accent"><b>{loading&&!srv?'…':(srv?.earned||0)}</b><small>LMX EARNED</small></div>
    </div>

    <div className="rf-progress">
      <div className="rf-progress-top"><span>REFERRAL PROGRESS</span><b>{completed} / {total} active</b></div>
      <div className="rf-track"><i style={{width:`${pct}%`}}/></div>
    </div>

    <div className="rf-link-label">YOUR PERSONAL LINK</div>
    <div className={`rf-link ${ready?'':'off'}`} onClick={copy} role="button" tabIndex={0}>
      <span>{ready?link:(loading?'Loading your link…':'Open Lumex inside Telegram to get your link')}</span>
    </div>
    <div className="rf-actions">
      <button className="rf-btn ghost" onClick={copy} disabled={!ready}>{copied?<><Check size={16}/> COPIED</>:<><Copy size={16}/> COPY LINK</>}</button>
      <button className="rf-btn solid" onClick={share} disabled={!ready}><Send size={16}/> SHARE</button>
    </div>

    <div className="rf-list-head"><span>YOUR EXPLORERS</span><small>{friends.length}</small></div>
    {friends.length===0
      ? <div className="rf-empty"><Gift size={18}/><span>{ready?'No explorers yet. Share your link to start your alliance.':'Your invited friends will appear here.'}</span></div>
      : <ul className="rf-list">{friends.map((f,i)=>{
          const st=f.status==='completed'?'completed':f.status==='rejected'?'rejected':'pending'
          return <li key={i} className="rf-row">
            <div className="rf-avatar">{String(f.name||'E').trim().charAt(0).toUpperCase()}</div>
            <div className="rf-who"><b>{f.name}</b><small>{st==='completed'&&f.completed_at?`Completed ${fmt(f.completed_at)}`:`Joined ${fmt(f.joined_at)}`}</small></div>
            <div className="rf-right">
              <span className={`rf-chip ${st}`}>{st==='completed'?<Check size={11}/>:st==='pending'?<Clock size={11}/>:null}{st==='completed'?'Completed':st==='rejected'?'Rejected':'Pending'}</span>
              <small>{st==='completed'?`+${f.reward} LMX`:st==='pending'?`+${INVITER_REWARD} LMX after 1st tap`:'—'}</small>
            </div>
          </li>})}</ul>}
  </div>
                                                                  }
                                                                                                                                                                    
