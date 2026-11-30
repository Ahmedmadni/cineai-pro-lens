import { describe, expect, it } from "vitest";
import { ActiveRecordingClock, averageBitrate, sourceMetrics } from "./recordingMetrics";
describe("recording measurements", () => {
  it("uses monotonic active time and excludes pauses", () => {
    const clock = new ActiveRecordingClock();
    clock.start(1000); clock.pause(3500); clock.pause(4000); clock.start(9000);
    expect(clock.seconds(10500)).toBe(4);
  });
  it("does not invent unknown source settings", () => {
    expect(sourceMetrics({},0,false)).toEqual({width:null,height:null,fps:null,encoderBitrate:null,audio:false});
    expect(sourceMetrics({width:1920,height:1080,frameRate:29.97},8000000,true).fps).toBe(29.97);
  });
  it("computes total average file bitrate only with finite positive duration", () => {
    expect(averageBitrate(1000000,2)).toBe(4000000);
    expect(averageBitrate(1000000,Infinity)).toBeNull();
    expect(averageBitrate(1000000,0)).toBeNull();
  });
});
