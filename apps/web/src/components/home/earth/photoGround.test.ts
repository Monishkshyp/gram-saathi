import { describe, expect, it } from "vitest";
import { computePhotoLayout, PLOT } from "./photoGround";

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
