'use strict';
// Offline processing of user-uploaded audio only. No master audio is exposed to the public catalogue.
(function(root){
  const PREVIEW_RATE=32000, MAX_PREVIEW=45, MIN_PREVIEW=2;
  function validateSelection(start,end,duration){
    if(![start,end,duration].every(Number.isFinite)||start<0||end>duration+1e-7||end-start<MIN_PREVIEW-1e-7||end-start>MAX_PREVIEW+1e-7)throw new Error('Select a preview from 2 to 45 seconds, within the beat.');
    return [start,Math.min(end,duration)];
  }
  function scan(buffer,bins=640){
    const data=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i));
    const length=buffer.length, peaks=[];
    for(let i=0;i<bins;i++){
      const a=Math.floor(i*length/bins),b=Math.min(length,Math.max(a+1,Math.floor((i+1)*length/bins)));let peak=0;
      for(let k=a;k<b;k++)for(const channel of data)peak=Math.max(peak,Math.abs(channel[k]));
      peaks.push(Math.round(Math.min(1,peak)*1000)/1000);
    }
    return peaks;
  }
  function encodePreview(buffer,start,end){
    [start,end]=validateSelection(start,end,buffer.duration);
    const channels=Math.min(2,buffer.numberOfChannels),frames=Math.floor((end-start)*PREVIEW_RATE+1e-7),bytes=frames*channels*2;
    const wav=new ArrayBuffer(44+bytes),view=new DataView(wav),data=Array.from({length:channels},(_,i)=>buffer.getChannelData(i));
    function str(offset,text){for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i));}
    str(0,'RIFF');view.setUint32(4,36+bytes,true);str(8,'WAVE');str(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,PREVIEW_RATE,true);view.setUint32(28,PREVIEW_RATE*channels*2,true);view.setUint16(32,channels*2,true);view.setUint16(34,16,true);str(36,'data');view.setUint32(40,bytes,true);
    const ratio=buffer.sampleRate/PREVIEW_RATE,first=start*buffer.sampleRate,last=buffer.length-1;
    for(let i=0;i<frames;i++){
      const pos=first+i*ratio,j=Math.min(last,Math.floor(pos)),f=pos-j,fade=Math.max(0,Math.min(1,i/PREVIEW_RATE,(frames-1-i)/PREVIEW_RATE));
      for(let c=0;c<channels;c++){
        const a=data[c][j]||0,b=data[c][Math.min(last,j+1)]||0,s=Math.min(1,Math.max(-1,(a+(b-a)*f)*fade));
        view.setInt16(44+(i*channels+c)*2,Math.round(s*(s<0?32768:32767)),true);
      }
    }
    return {blob:new Blob([wav],{type:'audio/wav'}),seconds:frames/PREVIEW_RATE,frames,sampleRate:PREVIEW_RATE};
  }
  root.KAYMX_AUDIO=Object.freeze({scan,encodePreview,validateSelection,MAX_PREVIEW,MIN_PREVIEW});
})(globalThis);
