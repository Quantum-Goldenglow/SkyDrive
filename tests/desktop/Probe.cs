using System;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Automation;
using SkyDrive;

static class Smoke
{
    [STAThread]
    static int Main()
    {
        var app = new Application { ShutdownMode=ShutdownMode.OnExplicitShutdown };
        var button = new Button{Content="指向验收", Width=150, Height=48};
        var input = new PasswordBox{Width=150, Height=32};
        var edit = new TextBox{Text="输入区域测试", Width=150, Height=32};
        var text = new TextBlock{Text="聊天文本不应读取", Width=150};
        var panel = new StackPanel{Margin=new Thickness(12)};
        panel.Children.Add(button);
        panel.Children.Add(input);
        panel.Children.Add(edit);
        panel.Children.Add(text);
        var w = new Window{Title="SkyDrive 控件测试", Width=280, Height=224, Content=panel,
            WindowStartupLocation=WindowStartupLocation.CenterScreen, Topmost=true, ShowActivated=false, ShowInTaskbar=false};
        async Task<TargetInfo> Get(FrameworkElement e)
        {
            var p=e.PointToScreen(new Point(e.ActualWidth/2, e.ActualHeight/2));
            return await Task.Run(()=> TargetProbe.Read((int)p.X,(int)p.Y)).WaitAsync(TimeSpan.FromSeconds(4));
        }
        w.ContentRendered += async (_,_) => {
            int exit=1;
            try {
                await Task.Delay(300);
                var target=await Get(button);
                if(target.App=="ProbeSmoke") {
                    Console.WriteLine(target);
                    await Task.Run(()=>{
                        var el=AutomationElement.FromPoint(new Point(target.X,target.Y));
                        if (el.Current.ProcessId==Environment.ProcessId)
                            Console.WriteLine(el.Current.ControlType.ProgrammaticName+" "+el.Current.BoundingRectangle+" "+el.Current.IsPassword);
                    }).WaitAsync(TimeSpan.FromSeconds(2));
                }
                var blocked=await Get(input);
                var editTarget=await Get(edit);
                var textTarget=await Get(text);
                bool matched=target.Safe && target.Name=="指向验收" && target.Role=="Button" && target.App=="ProbeSmoke";
                bool redacted=!blocked.Safe && blocked.Name.Length==0 && blocked.App=="ProbeSmoke";
                bool editRejected=!editTarget.Safe && editTarget.Name.Length==0 && editTarget.App=="ProbeSmoke";
                bool textRejected=!textTarget.Safe && textTarget.Name.Length==0 && textTarget.App=="ProbeSmoke";
                bool pure=TargetProbe.IsDshApp("DeepSeek Harness") && TargetProbe.IsDshApp("deepseek-harness")
                    && TargetProbe.IsDshApp("dsh") && !TargetProbe.IsDshApp("ProbeSmoke")
                    && TargetProbe.IsSensitiveRole("ControlType.Edit") && TargetProbe.IsSensitiveRole("PasswordEdit")
                    && TargetProbe.IsSensitiveRole("ComboBox") && !TargetProbe.IsSensitiveRole("Button")
                    && TargetProbe.SameProcess(42,42) && !TargetProbe.SameProcess(0,42) && !TargetProbe.SameProcess(41,42);
                var area=TargetProbe.SafeAreaOrReject(321,123,"DeepSeek Harness");
                bool areaOk=area.Safe && area.Name.Length==0 && area.Role=="Area" && area.App=="DeepSeek Harness"
                    && area.Left==297 && area.Top==107 && area.Width==48 && area.Height==32;
                var rejected=TargetProbe.SafeAreaOrReject(321,123,"notepad");
                bool rejectOk=!rejected.Safe && rejected.Name.Length==0 && rejected.Role.Length==0 && rejected.App=="notepad";
                Console.WriteLine($"Owned button identified: {matched}, password/input withheld: {redacted && editRejected}, non-DSH text withheld: {textRejected}");
                Console.WriteLine($"Rules ok: {pure && areaOk && rejectOk}");
                if(!matched || !redacted || !editRejected || !textRejected || !pure || !areaOk || !rejectOk)return;
                var h=new Highlight();
                h.Mark(target.X,target.Y,target.Left,target.Top,target.Width,target.Height,target.Name);
                await Task.Delay(350);
                bool visible=h.IsVisible && !h.IsHitTestVisible && !h.IsActive && h.ActualWidth>0;
                h.MoveBadge(target.X,target.Y,"本机标记测试");
                await Task.Delay(220);
                h.ClearMark();
                h.Close();
                Console.WriteLine($"Overlay shown, non-activating, excluded from WPF hit tests: {visible}");
                if(visible)exit=0;
            }
            catch(Exception e){Console.WriteLine(e.GetType().Name);}
            finally {w.Close();app.Shutdown(exit);}
        };
        w.Show();
        return app.Run();
    }
}
