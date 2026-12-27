'use strict';
const assert=require('node:assert/strict');
require('../Docs/studio-audio.js');
(async()=>{
const rate=48000, seconds=60, channel=new Float32Array(rate*seconds);channel.fill(.5);
const buffer={numberOfChannels:1,sampleRate:rate,length:channel.length,duration:seconds,getChannelData:()=>channel};
const peaks=KAYMX_AUDIO.scan(buffer);assert.equal(peaks.length,640);assert.equal(peaks[0],.5);
const result=KAYMX_AUDIO.encodePreview(buffer,10,55);assert.equal(result.seconds,45);const v=new DataView(await result.blob.arrayBuffer());assert.equal(v.getUint32(24,true),32000);assert.equal(v.getUint32(40,true),45*32000*2);const sample=i=>v.getInt16(44+i*2,true);assert.equal(sample(0),0);assert.equal(sample(45*32000-1),0);assert.equal(sample(32000),16384);assert(sample(16000)>8100&&sample(16000)<8300);assert(sample(45*32000-1-16000)>8100&&sample(45*32000-1-16000)<8300);
assert.throws(()=>KAYMX_AUDIO.encodePreview(buffer,0,45.01));assert.throws(()=>KAYMX_AUDIO.encodePreview(buffer,-1,12));assert.throws(()=>KAYMX_AUDIO.encodePreview(buffer,59,60));assert.throws(()=>KAYMX_AUDIO.encodePreview(buffer,20,61));
// Source content outside the selected range must not occur in the excerpt.
channel.fill(.9,0,rate*10);channel.fill(-.9,rate*55);const excerpt=await KAYMX_AUDIO.encodePreview(buffer,10,55).blob.arrayBuffer();const dv=new DataView(excerpt);for(let i=44;i<dv.byteLength;i+=2)assert(Math.abs(dv.getInt16(i,true))<=16384);
console.log('PASS: 640-bin waveform, 45-second exact WAV, sample fades, invalid-range rejection, no outside-selection audio.');
})().catch(e=>{console.error(e);process.exit(1)});
