// Place suggestions as you type (macOS), for the Location property: Apple's MKLocalSearchCompleter,
// the search the Maps app suggests from. No account or key; what is typed goes to Apple.
//
//   search(query: string): Promise<{ title: string; subtitle: string }[]>   // main thread
//
// A newer search answers the one before it with no results. Built by scripts/build-native.ts.
#import <MapKit/MapKit.h>
#include <node_api.h>

#include <string>
#include <utility>
#include <vector>

namespace {

using Results = std::vector<std::pair<std::string, std::string>>;

struct Pending {
  napi_deferred deferred;
  napi_threadsafe_function tsfn;
};

struct Payload {
  napi_deferred deferred;
  Results results;
};

// Resolves on the JS thread with an array of { title, subtitle }.
void Deliver(napi_env env, napi_value, void*, void* data) {
  auto* payload = static_cast<Payload*>(data);
  if (env != nullptr) {
    napi_value array;
    napi_create_array_with_length(env, payload->results.size(), &array);
    uint32_t i = 0;
    for (const auto& [title, subtitle] : payload->results) {
      napi_value item, t, s;
      napi_create_object(env, &item);
      napi_create_string_utf8(env, title.c_str(), title.size(), &t);
      napi_create_string_utf8(env, subtitle.c_str(), subtitle.size(), &s);
      napi_set_named_property(env, item, "title", t);
      napi_set_named_property(env, item, "subtitle", s);
      napi_set_element(env, array, i++, item);
    }
    napi_resolve_deferred(env, payload->deferred, array);
  }
  delete payload;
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
  auto* payload = new Payload{_pending.deferred, std::move(results)};
  napi_call_threadsafe_function(_pending.tsfn, payload, napi_tsfn_nonblocking);
  napi_release_threadsafe_function(_pending.tsfn, napi_tsfn_release);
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

napi_value Search(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  std::string query;
  if (argc >= 1) {
    size_t length = 0;
    if (napi_get_value_string_utf8(env, argv[0], nullptr, 0, &length) == napi_ok) {
      query.resize(length);
      napi_get_value_string_utf8(env, argv[0], query.data(), length + 1, &length);
    }
  }
  napi_value promise;
  Pending pending{};
  napi_create_promise(env, &pending.deferred, &promise);
  napi_value name;
  napi_create_string_utf8(env, "lydie-places", NAPI_AUTO_LENGTH, &name);
  napi_create_threadsafe_function(env, nullptr, nullptr, name, 0, 1, nullptr, nullptr, nullptr,
                                  Deliver, &pending.tsfn);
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
  };
  napi_define_properties(env, exports, sizeof(properties) / sizeof(properties[0]), properties);
  return exports;
}

}  // namespace

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
