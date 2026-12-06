// lydie-map-snapshot (macOS): draws a map picture with Apple's MKMapSnapshotter for the Map view.
// A program of its own because MapKit's snapshot renderer crashes inside Electron's main process.
// No account or key; the map tiles come from Apple, as in the Maps app.
//
// stdin:  { width, height, scale?, dark?, pins: [{ lat, lng }], center?: { lat, lng },
//           span?: { lat, lng } }   (center and span, or else a view fitting the pins)
// stdout: { image: base64 JPEG, width, height, points: [{ x, y }] (the pins, from the top left,
//           in points), center: { lat, lng }, span: { lat, lng } }, or { error } and exit code 1.
//
// Built by scripts/build-native.ts.
#import <AppKit/AppKit.h>
#import <MapKit/MapKit.h>

static double Clamp(double v, double lo, double hi) { return v < lo ? lo : v > hi ? hi : v; }

static double Num(id dict, NSString* key, double fallback) {
  if (![dict isKindOfClass:[NSDictionary class]]) return fallback;
  id v = dict[key];
  return [v isKindOfClass:[NSNumber class]] ? [v doubleValue] : fallback;
}

static void Finish(NSDictionary* out, int code) {
  NSData* json = [NSJSONSerialization dataWithJSONObject:out options:0 error:nil];
  [[NSFileHandle fileHandleWithStandardOutput] writeData:json];
  exit(code);
}

int main(void) {
  @autoreleasepool {
    NSData* input = [[NSFileHandle fileHandleWithStandardInput] readDataToEndOfFile];
    id options = [NSJSONSerialization JSONObjectWithData:input options:0 error:nil];
    if (![options isKindOfClass:[NSDictionary class]]) Finish(@{@"error" : @"bad input"}, 1);

    double width = Clamp(Num(options, @"width", 800), 50, 4000);
    double height = Clamp(Num(options, @"height", 500), 50, 4000);
    double scale = Clamp(Num(options, @"scale", 2), 1, 3);
    BOOL dark = Num(options, @"dark", 0) != 0;

    NSMutableData* pinData = [NSMutableData data];
    id pinList = options[@"pins"];
    if ([pinList isKindOfClass:[NSArray class]]) {
      for (id pin in [pinList subarrayWithRange:NSMakeRange(0, MIN([pinList count], 2000u))]) {
        CLLocationCoordinate2D c = CLLocationCoordinate2DMake(Num(pin, @"lat", 0), Num(pin, @"lng", 0));
        [pinData appendBytes:&c length:sizeof c];
      }
    }
    const CLLocationCoordinate2D* pins = pinData.bytes;
    NSUInteger pinCount = pinData.length / sizeof(CLLocationCoordinate2D);

    MKCoordinateRegion region;
    id center = options[@"center"], span = options[@"span"];
    if ([center isKindOfClass:[NSDictionary class]] && [span isKindOfClass:[NSDictionary class]]) {
      region = MKCoordinateRegionMake(
          CLLocationCoordinate2DMake(Clamp(Num(center, @"lat", 0), -85, 85), Num(center, @"lng", 0)),
          MKCoordinateSpanMake(Clamp(Num(span, @"lat", 1), 0.002, 150), Clamp(Num(span, @"lng", 1), 0.002, 300)));
    } else if (pinCount > 0) {
      MKMapRect rect = MKMapRectNull;
      for (NSUInteger i = 0; i < pinCount; i++) {
        MKMapPoint p = MKMapPointForCoordinate(pins[i]);
        rect = MKMapRectUnion(rect, MKMapRectMake(p.x, p.y, 0, 0));
      }
      // Room round the pins, and a street-level view for a single one.
      double pad = MAX(MAX(rect.size.width, rect.size.height) * 0.2, 6000.0);
      region = MKCoordinateRegionForMapRect(MKMapRectInset(rect, -pad, -pad));
    } else {
      // Australia, for a map with nothing on it yet.
      region = MKCoordinateRegionMake(CLLocationCoordinate2DMake(-27, 134), MKCoordinateSpanMake(40, 40));
    }

    [NSApplication sharedApplication];
    [NSApp setActivationPolicy:NSApplicationActivationPolicyProhibited];

    MKMapSnapshotOptions* snap = [[MKMapSnapshotOptions alloc] init];
    snap.region = region;
    snap.size = NSMakeSize(width, height);
    snap.appearance = [NSAppearance appearanceNamed:dark ? NSAppearanceNameDarkAqua : NSAppearanceNameAqua];
    MKMapSnapshotter* snapshotter = [[MKMapSnapshotter alloc] initWithOptions:snap];
    [snapshotter startWithCompletionHandler:^(MKMapSnapshot* snapshot, NSError* error) {
      if (error != nil || snapshot == nil) Finish(@{@"error" : error.localizedDescription ?: @"no map"}, 1);
      NSBitmapImageRep* rep =
          [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL
                                                  pixelsWide:(NSInteger)(width * scale)
                                                  pixelsHigh:(NSInteger)(height * scale)
                                               bitsPerSample:8
                                             samplesPerPixel:4
                                                    hasAlpha:YES
                                                    isPlanar:NO
                                              colorSpaceName:NSDeviceRGBColorSpace
                                                 bytesPerRow:0
                                                bitsPerPixel:0];
      rep.size = NSMakeSize(width, height);
      [NSGraphicsContext saveGraphicsState];
      [NSGraphicsContext setCurrentContext:[NSGraphicsContext graphicsContextWithBitmapImageRep:rep]];
      [snapshot.image drawInRect:NSMakeRect(0, 0, width, height)];
      [NSGraphicsContext restoreGraphicsState];
      NSData* jpeg = [rep representationUsingType:NSBitmapImageFileTypeJPEG
                                       properties:@{NSImageCompressionFactor : @0.85}];

      // AppKit's points start at the bottom left; the page's at the top left.
      NSMutableArray* points = [NSMutableArray array];
      for (NSUInteger i = 0; i < pinCount; i++) {
        NSPoint p = [snapshot pointForCoordinate:pins[i]];
        [points addObject:@{@"x" : @(p.x), @"y" : @(height - p.y)}];
      }
      MKCoordinateRegion r = snap.region;
      Finish(@{
        @"image" : [jpeg base64EncodedStringWithOptions:0],
        @"width" : @(width),
        @"height" : @(height),
        @"points" : points,
        @"center" : @{@"lat" : @(r.center.latitude), @"lng" : @(r.center.longitude)},
        @"span" : @{@"lat" : @(r.span.latitudeDelta), @"lng" : @(r.span.longitudeDelta)},
      }, 0);
    }];
    [NSApp run];
  }
  return 0;
}
