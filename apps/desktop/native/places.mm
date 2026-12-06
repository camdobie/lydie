// Apple Maps for the Location property and the Map view (macOS). No account or key; what is
// searched goes to Apple, as in the Maps app. Map pictures are drawn by native/map-snapshot.m.
//
//   search(query: string): Promise<{ title: string; subtitle: string }[]>
//     Suggestions as you type (MKLocalSearchCompleter). A newer search answers older ones with [].
//   geocode(address: string): Promise<{ lat: number; lng: number } | null>
//     Where an address is (MKLocalSearch).
//
// All on the main thread. Built by scripts/build-native.ts.
#import <MapKit/MapKit.h>
#include <node_api.h>

#include <functional>
#include <string>
#include <utility>
#include <vector>

namespace {

using Results = std::vector<std::pair<std::string, std::string>>;

struct Pending {
  napi_deferred deferred;
  napi_threadsafe_function tsfn;
};

// What a promise resolves with, built on the JS thread.
struct Payload {
  napi_deferred deferred;
  std::function<napi_value(napi_env)> build;
};

void Deliver(napi_env env, napi_value, void*, void* data) {
  auto* payload = static_cast<Payload*>(data);
  if (env != nullptr) napi_resolve_deferred(env, payload->deferred, payload->build(env));
  delete payload;
}

// Resolves `pending` from the main thread (through its threadsafe function) and releases it.
void Resolve(Pending pending, std::function<napi_value(napi_env)> build) {
  auto* payload = new Payload{pending.deferred, std::move(build)};
  napi_call_threadsafe_function(pending.tsfn, payload, napi_tsfn_nonblocking);
  napi_release_threadsafe_function(pending.tsfn, napi_tsfn_release);
}

Pending NewPending(napi_env env, napi_value* promise) {
  Pending pending{};
  napi_create_promise(env, &pending.deferred, promise);
  napi_value name;
  napi_create_string_utf8(env, "lydie-maps", NAPI_AUTO_LENGTH, &name);
  napi_create_threadsafe_function(env, nullptr, nullptr, name, 0, 1, nullptr, nullptr, nullptr,
                                  Deliver, &pending.tsfn);
  return pending;
}

napi_value Number(napi_env env, double value) {
  napi_value out;
  napi_create_double(env, value, &out);
  return out;
}

napi_value Point(napi_env env, const char* a, double x, const char* b, double y) {
  napi_value out;
  napi_create_object(env, &out);
  napi_set_named_property(env, out, a, Number(env, x));
  napi_set_named_property(env, out, b, Number(env, y));
  return out;
}

napi_value BuildResults(napi_env env, const Results& results) {
  napi_value array;
  napi_create_array_with_length(env, results.size(), &array);
  uint32_t i = 0;
  for (const auto& [title, subtitle] : results) {
    napi_value item, t, s;
    napi_create_object(env, &item);
    napi_create_string_utf8(env, title.c_str(), title.size(), &t);
    napi_create_string_utf8(env, subtitle.c_str(), subtitle.size(), &s);
    napi_set_named_property(env, item, "title", t);
    napi_set_named_property(env, item, "subtitle", s);
    napi_set_element(env, array, i++, item);
  }
  return array;
}

std::string StringArg(napi_env env, napi_value value) {
  std::string out;
  size_t length = 0;
  if (napi_get_value_string_utf8(env, value, nullptr, 0, &length) == napi_ok) {
    out.resize(length);
    napi_get_value_string_utf8(env, value, out.data(), length + 1, &length);
  }
  return out;
}



}  // namespace

@interface LydiePlaces : NSObject <MKLocalSearchCompleterDelegate>
@property(nonatomic, strong) MKLocalSearchCompleter* completer;
- (void)search:(NSString*)query pending:(Pending)pending;
@end

@implementation LydiePlaces {
  bool _hasPending;
  Pending _pending;
}

- (instancetype)init {
  if ((self = [super init])) {
    _completer = [[MKLocalSearchCompleter alloc] init];
    _completer.delegate = self;
    _completer.resultTypes =
        MKLocalSearchCompleterResultTypeAddress | MKLocalSearchCompleterResultTypePointOfInterest;
    _hasPending = false;
  }
  return self;
}

- (void)finish:(Results)results {
  if (!_hasPending) return;
  _hasPending = false;
  Resolve(_pending, [results](napi_env env) { return BuildResults(env, results); });
}

- (Results)current {
  Results out;
  for (MKLocalSearchCompletion* c in _completer.results) {
    if (out.size() >= 8) break;
    out.emplace_back(std::string(c.title.UTF8String ?: ""), std::string(c.subtitle.UTF8String ?: ""));
  }
  return out;
}

- (void)search:(NSString*)query pending:(Pending)pending {
  [self finish:{}];
  _pending = pending;
  _hasPending = true;
  if (query.length == 0) {
    [self finish:{}];
    return;
  }
  // The same text again gives no new callback: answer with what is there.
  if ([_completer.queryFragment isEqualToString:query] && !_completer.isSearching) {
    [self finish:[self current]];
    return;
  }
  _completer.queryFragment = query;
}

- (void)completerDidUpdateResults:(MKLocalSearchCompleter*)completer {
  [self finish:[self current]];
}

- (void)completer:(MKLocalSearchCompleter*)completer didFailWithError:(NSError*)error {
  [self finish:{}];
}
@end

namespace {

LydiePlaces* places = nil;

NSString* ToNSString(const std::string& s) {
  return [[NSString alloc] initWithBytes:s.data() length:s.size() encoding:NSUTF8StringEncoding]
             ?: @"";
}

napi_value Geocode(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  std::string address = argc >= 1 ? StringArg(env, argv[0]) : "";
  napi_value promise;
  Pending pending = NewPending(env, &promise);
  MKLocalSearchRequest* request = [[MKLocalSearchRequest alloc] init];
  request.naturalLanguageQuery = ToNSString(address);
  MKLocalSearch* search = [[MKLocalSearch alloc] initWithRequest:request];
  [search startWithCompletionHandler:^(MKLocalSearchResponse* response, NSError* error) {
    MKMapItem* item = response.mapItems.firstObject;
    if (error != nil || item == nil) {
      Resolve(pending, [](napi_env e) {
        napi_value null;
        napi_get_null(e, &null);
        return null;
      });
      return;
    }
    CLLocationCoordinate2D c = item.placemark.coordinate;
    Resolve(pending, [c](napi_env e) { return Point(e, "lat", c.latitude, "lng", c.longitude); });
  }];
  return promise;
}

napi_value Search(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  std::string query = argc >= 1 ? StringArg(env, argv[0]) : "";
  napi_value promise;
  Pending pending = NewPending(env, &promise);
  if (places == nil) places = [[LydiePlaces alloc] init];
  NSString* text = [[NSString alloc] initWithBytes:query.data()
                                            length:query.size()
                                          encoding:NSUTF8StringEncoding];
  [places search:(text ?: @"") pending:pending];
  return promise;
}

napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor properties[] = {
      {"search", nullptr, Search, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"geocode", nullptr, Geocode, nullptr, nullptr, nullptr, napi_default, nullptr},
  };
  napi_define_properties(env, exports, sizeof(properties) / sizeof(properties[0]), properties);
  return exports;
}

}  // namespace

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
