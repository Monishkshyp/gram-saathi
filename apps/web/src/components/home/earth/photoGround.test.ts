import { describe, expect, it } from "vitest";
import { computePhotoLayout, PLOT, photoBlend } from "./photoGround";

describe("photographic sample parcel layout", () => {
  for (const [width,height,slot] of [
    [1440,900,{left:650,top:76,width:620,height:295}],
    [1440,818,{left:650,top:66,width:620,height:292}],
    [1280,720,{left:580,top:66,width:620,height:195}],
    [390,844,{left:19,top:68,width:352,height:310}],
    [360,740,{left:18,top:68,width:324,height:246}],
    [320,568,{left:16,top:60,width:288,height:151}],
  ] as const) {
    it(`fits the entire parcel above the cards at ${width}×${height}`,()=>{
      const result=computePhotoLayout(width,height,slot),p=result.plot;
      expect(result.fits).toBe(true);
      expect(p.left).toBeGreaterThanOrEqual(slot.left);
      expect(p.left+p.width).toBeLessThanOrEqual(slot.left+slot.width+.001);
      expect(p.top).toBeGreaterThanOrEqual(slot.top+48-.001);
      expect(p.top+p.height).toBeLessThanOrEqual(slot.top+slot.height+.001);
      expect(p.width/p.height).toBeCloseTo((PLOT.right-PLOT.left)/(PLOT.bottom-PLOT.top),7);
      expect(result.labelY).toBeCloseTo(p.top,7);
    });
  }
});


describe("scroll-linked photo crossfade", () => {
  it("is bounded, continuous and reversible across both scene boundaries", () => {
    expect(photoBlend(2.54)).toBe(0);
    expect(photoBlend(3.01)).toBe(1);
    const forward = Array.from({length: 101}, (_,i) => photoBlend(2.5+i*.006));
    for (let i=0;i<=100;i++) expect(photoBlend(3.1-i*.006)).toBeCloseTo(forward[100-i]!,10);
    for (let i=1;i<forward.length;i++) {
      expect(forward[i]).toBeGreaterThanOrEqual(forward[i-1]!);
      expect(forward[i]! - forward[i-1]!).toBeLessThan(.025);
    }
  });
  it("reserves the measured height of a wrapped Hindi parcel label", () => {
    const slot={left:16,top:84,width:288,height:180};
    const result=computePhotoLayout(320,568,slot,70);
    expect(result.plot.top-84).toBeGreaterThanOrEqual(slot.top-.001);
    expect(result.plot.top+result.plot.height).toBeLessThanOrEqual(slot.top+slot.height);
  });
  it("does not force a minimum parcel scale that overflows a tiny safe zone", () => {
    const slot={left:0,top:0,width:100,height:59};
    const p=computePhotoLayout(320,568,slot).plot;
    expect(p.top+p.height).toBeLessThanOrEqual(59);
  });
});
