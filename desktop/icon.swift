import AppKit
let path = "build/AppIcon.iconset"
try? FileManager.default.createDirectory(atPath:path,withIntermediateDirectories:true)
for size in [16,32,128,256,512]{
 for scale in [1,2]{
  let w=CGFloat(size*scale)
  let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:Int(w),pixelsHigh:Int(w),bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
  NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:bitmap)
  let t=NSAffineTransform();t.translateX(by:w/2,yBy:w/2);t.scale(by:w/1024);t.concat()
  NSColor(calibratedWhite:0.09,alpha:1).setFill()
  NSBezierPath(roundedRect:NSRect(x:-420,y:-420,width:840,height:840),xRadius:184,yRadius:184).fill()
  for _ in 0..<10{
   let rot=NSAffineTransform();rot.rotate(byDegrees:36);rot.concat()
   NSColor(calibratedRed:0.31,green:1,blue:0.64,alpha:1).setFill()
   NSBezierPath(roundedRect:NSRect(x:-37,y:74,width:74,height:226),xRadius:18,yRadius:18).fill()
  }
  NSGraphicsContext.current=nil
  let file=path+"/icon_\(size)x\(size)"+(scale==2 ? "@2x":"")+".png"
  try bitmap.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:file))
 }
}
