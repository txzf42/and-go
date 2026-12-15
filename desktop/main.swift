import AppKit
import WebKit
import UniformTypeIdentifiers

let fm = FileManager.default
let test = CommandLine.arguments.contains("--verify")
let live = test && CommandLine.arguments.contains("--agent-check")
let root = Bundle.main.resourceURL!.appendingPathComponent("studio")
let docs = test ? URL(fileURLWithPath:fm.currentDirectoryPath).appendingPathComponent("checks") : fm.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("AND-Go")
try! fm.createDirectory(at:docs,withIntermediateDirectories:true)
let codex = ["/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex"] + [".codex/packages/standalone/bin/codex",".local/bin/codex"].map { fm.homeDirectoryForCurrentUser.appendingPathComponent($0).path } + ["/opt/homebrew/bin/codex","/usr/local/bin/codex","/Applications/Codex.app/Contents/Resources/codex"]
func log(_ s:String) {if test {FileHandle.standardOutput.write(Data((s+"\n").utf8))}}

// 只提供包内静态资源，不启动网络服务。
final class Assets:NSObject,WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url=task.request.url, url.host=="studio" else {task.didFailWithError(URLError(.badURL));return}
        let file=root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path+"/"), let data=try? Data(contentsOf:file) else { log("找不到 "+url.path);task.didFailWithError(URLError(.fileDoesNotExist));return }
        let mime=["html":"text/html","js":"text/javascript","css":"text/css","wasm":"application/wasm","woff2":"font/woff2","ttf":"font/ttf","svg":"image/svg+xml","png":"image/png"][file.pathExtension] ?? "application/octet-stream"
        let response=HTTPURLResponse(url:url,statusCode:200,httpVersion:"HTTP/1.1",headerFields:["Content-Type":mime,"Access-Control-Allow-Origin":"*","Content-Length":String(data.count)])!
        task.didReceive(response);task.didReceive(data);task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class Studio:NSObject,NSApplicationDelegate,WKScriptMessageHandler,WKNavigationDelegate,NSWindowDelegate {
    var window:NSWindow!
    var web:WKWebView!
    var job:Process?
    var quitting=false
    func applicationDidFinishLaunching(_ note:Notification) {
        let menu=NSMenu()
        for (label,items) in [("AND-Go",[("退出 AND-Go","q")]),("文件",[("新建","n"),("打开…","o"),("保存副本…","s"),("导出…","e")]),("编辑",[("撤销","z"),("重做","Z"),("剪切","x"),("拷贝","c"),("粘贴","v"),("全选","a")]),("窗口",[("最小化","m"),("关闭","w")])] {
            let item=menu.addItem(withTitle:label,action:nil,keyEquivalent:"")
            let sub=NSMenu(title:label);item.submenu=sub
            for (title,key) in items {
                let sel=["q":"terminate:","m":"performMiniaturize:","w":"performClose:","x":"cut:","c":"copy:","v":"paste:","a":"selectAll:"][key]
                let it=sub.addItem(withTitle:title,action:sel.map{NSSelectorFromString($0)} ?? #selector(command(_:)),keyEquivalent:key)
                if sel==nil { it.target=self }
            }
        }
        NSApp.mainMenu=menu
        let config=WKWebViewConfiguration()
        config.setURLSchemeHandler(Assets(),forURLScheme:"andgo")
        config.userContentController.add(self,name:"host")
        let screen=NSScreen.main!.visibleFrame
        let frame=NSRect(x:0,y:0,width:min(1520,screen.width-36),height:min(960,screen.height-32))
        window=NSWindow(contentRect:frame,styleMask:[.titled,.closable,.miniaturizable,.resizable,.fullSizeContentView],backing:.buffered,defer:false)
        window.title="AND-Go";window.titlebarAppearsTransparent=true;window.titleVisibility = .hidden
        window.minSize=NSSize(width:960,height:620);window.delegate=self
        web=WKWebView(frame:frame,configuration:config);web.navigationDelegate=self
        window.contentView=web;window.center()
        if test { window.ignoresMouseEvents=true; window.orderBack(nil) }
        else { window.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true) }
        if test {
            DispatchQueue.main.asyncAfter(deadline:.now()+180) {log("验证超时");NSApp.terminate(nil)}
        }
        web.load(URLRequest(url:URL(string:"andgo://studio/index.html"+(live ? "?agent":test ? "?verify":""))!))
    }
    func webView(_ view:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void) {
        decisionHandler(action.request.url?.scheme=="andgo" && action.request.url?.host=="studio" ? .allow:.cancel)
    }
    @objc func command(_ item:NSMenuItem) {
        web.evaluateJavaScript("window.menu?.('\(item.keyEquivalent)')")
    }
    func windowShouldClose(_ sender:NSWindow)->Bool {NSApp.terminate(nil);return false}
    func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply {
        if test || quitting || web==nil {return .terminateNow}
        web.callAsyncJavaScript("return await window.flushDraft?.()",arguments:[:],in:nil,in:.page){ result in
            var allow=true
            if case .failure = result {
                let alert=NSAlert();alert.messageText="本次草稿未能保存";alert.addButton(withTitle:"继续编辑");alert.addButton(withTitle:"放弃并退出")
                allow=alert.runModal() == .alertSecondButtonReturn
            }
            if allow {self.job?.terminate();self.quitting=true}
            sender.reply(toApplicationShouldTerminate:allow)
        }
        return .terminateLater
    }
    func userContentController(_ c:WKUserContentController,didReceive m:WKScriptMessage){
        guard m.frameInfo.isMainFrame,let b=m.body as? [String:Any],let op=b["op"] as? String else{return}
        if op=="log" {log(b["message"] as? String ?? "");return}
        let id=b["id"] as? Int ?? 0
        func reply(_ value:Any,_ ok:Bool=true){
            let payload:[String:Any]=["id":id,"ok":ok,"value":value]
            web.callAsyncJavaScript("window.reply(r)",arguments:["r":payload],in:nil,in:.page,completionHandler:nil)
        }
        let draft=docs.appendingPathComponent("draft.json")
        let name=String((b["name"] as? String ?? "作品").replacingOccurrences(of:"/",with:"-").prefix(120))
        do {
            switch op {
            case "status": reply(codex.contains(where:fm.isExecutableFile))
            case "restore":reply((try? Data(contentsOf:draft)).flatMap{try? JSONSerialization.jsonObject(with:$0)} ?? NSNull())
            case "draft":
                let data=try JSONSerialization.data(withJSONObject:["name":name,"file":b["file"] as? String ?? ""])
                try data.write(to:draft,options:.atomic);reply(true)
            case "ask":
                let alert=NSAlert();alert.messageText="切换项目？";alert.informativeText="当前草稿将被替换。需要保留时，请先保存项目副本。"
                alert.addButton(withTitle:"保存副本");alert.addButton(withTitle:"取消");alert.addButton(withTitle:"直接切换")
                reply(alert.runModal().rawValue-1000)
            case "open","image":
                let panel=NSOpenPanel()
                panel.allowedContentTypes=op=="open" ? [UTType(filenameExtension:"fig") ?? .data,UTType(filenameExtension:"andgo") ?? .data] : [.png,.jpeg,.webP,.svg]
                guard panel.runModal() == .OK,let file=panel.url else {reply(NSNull());return}
                let data=try Data(contentsOf:file,options:.mappedIfSafe)
                if data.count>80000000 {reply("预览版单个文件上限为 80 MB",false);return}
                reply(["name":file.lastPathComponent,"file":data.base64EncodedString()])
            case "save":
                guard let data=Data(base64Encoded:b["file"] as? String ?? "") else {reply("编码错误",false);return}
                let file:URL
                if test {file=docs.appendingPathComponent(name)}
                else {
                    let panel=NSSavePanel();panel.nameFieldStringValue=name
                    guard panel.runModal() == .OK,let dest=panel.url else {reply(false);return}
                    file=dest
                }
                try data.write(to:file,options:.atomic);reply(true)
            case "drag":if let event=NSApp.currentEvent {window.performDrag(with:event)};reply(true)
            case "stop":job?.terminate();reply(true)
            case "agent":
                guard job==nil,let bin=codex.first(where:fm.isExecutableFile),let prompt=b["prompt"] as? String,prompt.utf8.count<65000 else {reply("请检查本机助手或缩小选区",false);return}
                let dir=fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
                try fm.createDirectory(at:dir,withIntermediateDirectories:true)
                let out=dir.appendingPathComponent("result.json")
                let p=Process();p.executableURL=URL(fileURLWithPath:bin);p.currentDirectoryURL=dir
                p.arguments=["exec","--ignore-user-config","--ephemeral","--skip-git-repo-check","-s","read-only","--output-schema",root.appendingPathComponent("schema.json").path,"-o",out.path,"-"]
                let pipe=Pipe();p.standardInput=pipe;p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice
                p.terminationHandler={ proc in
                    DispatchQueue.main.async {
                        self.job=nil
                        defer {try? fm.removeItem(at:dir)}
                        if proc.terminationStatus==0,let result=try? String(contentsOf:out,encoding:.utf8){reply(result)}
                        else {reply("请求未完成，请检查本机 Codex 登录、额度与网络，或缩小选区重试。",false)}
                    }
                }
                try p.run();job=p
                DispatchQueue.global().async {try? pipe.fileHandleForWriting.write(contentsOf:Data(prompt.utf8));try? pipe.fileHandleForWriting.close()}
                DispatchQueue.main.asyncAfter(deadline:.now()+150){if p.isRunning {p.terminate()}}
            case "shot" where test:
                web.takeSnapshot(with:nil){image,_ in
                    if let data=image?.tiffRepresentation,let bitmap=NSBitmapImageRep(data:data){try? bitmap.representation(using:.png,properties:[:])?.write(to:docs.appendingPathComponent(name+".png"))}
                    reply(true)
                }
            case "done" where test:
                log("VERIFIED")
                web.takeSnapshot(with:nil){image,_ in
                    if let data=image?.tiffRepresentation,let bitmap=NSBitmapImageRep(data:data){try? bitmap.representation(using:.png,properties:[:])?.write(to:docs.appendingPathComponent("editor.png"))}
                    NSApp.terminate(nil)
                }
            default:reply("未知操作",false)
            }
        } catch {reply(error.localizedDescription,false)}
    }
}
let app=NSApplication.shared, delegate=Studio()
app.delegate=delegate
app.setActivationPolicy(.regular)
app.run()
