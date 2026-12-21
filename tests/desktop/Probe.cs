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
        var panel = new StackPanel{Margin=new Thickness(12)};
        panel.Children.Add(button);
        panel.Children.Add(input);
        var w = new Window{Title="SkyDrive 控件测试", Width=280, Height=158, Content=panel,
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
                bool matched=target.Safe && target.Name=="指向验收" && target.Role=="Button" && target.App=="ProbeSmoke";
                bool redacted=!blocked.Safe && blocked.Name.Length==0 && blocked.App=="ProbeSmoke";
                Console.WriteLine($"Owned button identified: {matched}, password box withheld: {redacted}");
                if(!matched || !redacted)return;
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
