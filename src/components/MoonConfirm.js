import {useId,useRef} from 'react';
import {HeaderCancelIcon} from './UiIcons';
import s from '../styles/Eros.module.css';

export function RoomConfirm({confirmation,request,busy,onClose}){
  const titleId=useId(),infoId=useId();
  return (
    <dialog ref={confirmation} className={s.roomConfirm} aria-labelledby={titleId} aria-describedby={infoId} onClose={onClose}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM12 8v5m0 3v.1"/></svg>
      <h3 id={titleId}>{request?.title}</h3>
      <p id={infoId}>{request?.info}</p>
      <div>
        <button type="button" onClick={()=>confirmation.current.close()}>取消</button>
        <button type="button" disabled={busy} onClick={()=>{confirmation.current.close();request?.run();}}>{request?.label}</button>
      </div>
      <button type="button" className={s.popupClose} aria-label="關閉" onClick={()=>confirmation.current.close()}><HeaderCancelIcon size={19}/></button>
    </dialog>
  );
}

export function ConfirmAction({children,title,info,label,onConfirm,disabled,className}){
  const confirmation=useRef(null);
  return <>
    <button type="button" className={className} disabled={disabled} aria-haspopup="dialog"
      onClick={()=>confirmation.current.showModal()}>{children}</button>
    <RoomConfirm confirmation={confirmation} busy={disabled} request={{title,info,label,run:onConfirm}}/>
  </>;
}
